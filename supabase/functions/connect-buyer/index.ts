/**
 * POST { offerId, quantityQuintals, farmerPhone, otpCode }   (exactly these keys — nothing else is accepted)
 *
 * Server-authoritative flow:
 *   1. Verify the farmer's OTP (proves phone ownership).
 *   2. Load the offer from buyer_offers by id — prices sent by a client are never used.
 *   3. Run calculateNetReturn() here on the DB offer + quantity.
 *   4. HMAC-SHA256 the phone for lookup; AES-256-GCM encrypt it into user_pii_vault.
 *   5. Insert an immutable deal_requests row with the price / net-in-hand snapshot.
 *
 * Verification attempts are rate limited (5 per phone and 20 per IP per 15 minutes) to stop
 * OTP guessing. The offer is checked before the OTP so a farmer doesn't burn a code on an
 * offer that has expired.
 */
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { ConfigError, clientIp, fail, json, preflight, readStrictBody, requireEnv } from "../_shared/http.ts";
import { encryptPhone, hmacPhone } from "../_shared/crypto.ts";
import { MINUTE, allow } from "../_shared/ratelimit.ts";
import { verifyOtp } from "../_shared/otp.ts";
import { calculateNetReturn } from "../_shared/calculator.ts";
import { isOtpCode, isQuantity, isUuid, normaliseIndianPhone } from "../_shared/validate.ts";

const UNIQUE_VIOLATION = "23505";

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    const body = await readStrictBody(req, ["offerId", "quantityQuintals", "farmerPhone", "otpCode"]);
    if (!body) return fail(req, 400, "bad_request");
    const { offerId, quantityQuintals, otpCode } = body;
    const phone = normaliseIndianPhone(body.farmerPhone);
    if (!isUuid(offerId) || !isQuantity(quantityQuintals) || !isOtpCode(otpCode) || !phone) {
      return fail(req, 400, "bad_request");
    }

    const phoneHmac = await hmacPhone(phone);
    if (!(await allow(`verify:ip:${clientIp(req)}`, 20, 15 * MINUTE))) return fail(req, 429, "rate_limited");
    if (!(await allow(`verify:phone:${phoneHmac}`, 5, 15 * MINUTE))) return fail(req, 429, "rate_limited");

    const db = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Load the authoritative offer (service role; re-check the same rules as the public RLS policy).
    const { data: offer, error: offerError } = await db
      .from("buyer_offers")
      .select("*, buyer:buyer_profiles!inner(id, display_name, is_kyc_verified)")
      .eq("id", offerId)
      .maybeSingle();
    if (offerError) throw offerError;

    const now = Date.now();
    const usable =
      offer &&
      offer.is_active &&
      offer.buyer?.is_kyc_verified &&
      (offer.valid_until === null || new Date(offer.valid_until).getTime() > now);
    if (!usable) return fail(req, 404, "offer_unavailable");

    const min = Number(offer.min_quantity_quintals);
    const max = offer.max_quantity_quintals === null ? null : Number(offer.max_quantity_quintals);
    if (quantityQuintals < min || (max !== null && quantityQuintals > max)) {
      return json(req, 422, { error: "quantity_out_of_range", min, max });
    }

    // Step 1: phone ownership.
    if (!(await verifyOtp(phone, otpCode))) return fail(req, 401, "invalid_otp");

    // Step 3: compute on the server from DB values only.
    const calc = calculateNetReturn(
      {
        quotedPricePerQuintal: Number(offer.quoted_price_per_quintal),
        freightCost: Number(offer.freight_cost),
        gradingCost: Number(offer.grading_cost),
        handlingCost: Number(offer.handling_cost),
        storageCost: Number(offer.storage_cost),
        marketFee: Number(offer.market_fee),
        otherDeductions: Number(offer.other_deductions),
        spoilageRiskAllowance: Number(offer.spoilage_risk_allowance),
      },
      quantityQuintals,
      0
    );

    // Step 4: PII vault — one row per phone (looked up by HMAC, stored encrypted).
    const vaultId = await upsertVault(db, phone, phoneHmac);

    // Step 5: immutable snapshot.
    const snapshot = {
      offer_id: offer.id,
      buyer_id: offer.buyer.id,
      farmer_phone_hmac: phoneHmac,
      pii_vault_id: vaultId,
      crop: offer.crop,
      quantity_quintals: quantityQuintals,
      snapshot_quoted_price: calc.quotedPrice,
      snapshot_gross_revenue: calc.grossRevenue,
      snapshot_total_costs: calc.totalSaleExpenses,
      snapshot_net_in_hand: calc.netSaleRealisation,
      snapshot_itemized_costs: calc.itemizedCosts,
    };

    const { data: deal, error: dealError } = await db
      .from("deal_requests")
      .insert(snapshot)
      .select("id, status, quantity_quintals, snapshot_quoted_price, snapshot_net_in_hand, created_at")
      .single();

    if (dealError?.code === UNIQUE_VIOLATION) {
      // Farmer already has an open request for this offer — return it instead of duplicating.
      const { data: existing, error: existingError } = await db
        .from("deal_requests")
        .select("id, status, quantity_quintals, snapshot_quoted_price, snapshot_net_in_hand, created_at")
        .eq("offer_id", offer.id)
        .eq("farmer_phone_hmac", phoneHmac)
        .eq("status", "PENDING")
        .single();
      if (existingError) throw existingError;
      return json(req, 200, { deal: toPublicDeal(existing, offer.buyer.display_name), duplicate: true });
    }
    if (dealError) throw dealError;

    return json(req, 201, { deal: toPublicDeal(deal, offer.buyer.display_name), duplicate: false });
  } catch (err) {
    console.error("connect-buyer error", err instanceof ConfigError ? err.message : err);
    return fail(req, 503, "service_unavailable");
  }
});

// deno-lint-ignore no-explicit-any
async function upsertVault(db: any, phone: string, phoneHmac: string): Promise<string> {
  const find = async () => {
    const { data, error } = await db.from("user_pii_vault").select("id").eq("phone_hmac", phoneHmac).maybeSingle();
    if (error) throw error;
    return data?.id as string | undefined;
  };

  const existing = await find();
  if (existing) return existing;

  const { ciphertext, iv } = await encryptPhone(phone);
  const { data, error } = await db
    .from("user_pii_vault")
    .insert({ phone_hmac: phoneHmac, phone_ciphertext: ciphertext, phone_iv: iv })
    .select("id")
    .single();
  if (error?.code === UNIQUE_VIOLATION) {
    const raced = await find(); // another request created it at the same moment
    if (raced) return raced;
  }
  if (error) throw error;
  return data.id;
}

function toPublicDeal(
  deal: {
    id: string;
    status: string;
    quantity_quintals: number | string;
    snapshot_quoted_price: number | string;
    snapshot_net_in_hand: number | string;
    created_at: string;
  },
  buyerName: string
) {
  return {
    id: deal.id,
    status: deal.status,
    buyerName,
    quantityQuintals: Number(deal.quantity_quintals),
    quotedPrice: Number(deal.snapshot_quoted_price),
    netInHand: Number(deal.snapshot_net_in_hand),
    createdAt: deal.created_at,
  };
}
