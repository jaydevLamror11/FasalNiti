/**
 * Buyer side of a deal.  POST { dealId, action }  with  Authorization: Bearer <buyer's Supabase session token>
 *
 *   action "accept"  — PENDING → MUTUAL_ACCEPTED (the farmer already agreed by sending the request)
 *   action "decline" — PENDING → DECLINED
 *   action "contact" — returns the farmer's phone number, ONLY if the deal is MUTUAL_ACCEPTED
 *
 * The caller must be signed in, linked to a KYC-verified buyer_profiles row, and own the deal.
 */
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { ConfigError, fail, json, preflight, readStrictBody, requireEnv } from "../_shared/http.ts";
import { decryptPhone } from "../_shared/crypto.ts";
import { isUuid } from "../_shared/validate.ts";

const ACTIONS = ["accept", "decline", "contact"] as const;
type Action = (typeof ACTIONS)[number];

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return fail(req, 401, "unauthorized");

    const body = await readStrictBody(req, ["dealId", "action"]);
    if (!body || !isUuid(body.dealId) || !ACTIONS.includes(body.action as Action)) {
      return fail(req, 400, "bad_request");
    }
    const action = body.action as Action;

    const db = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await db.auth.getUser(token);
    if (userError || !userData.user) return fail(req, 401, "unauthorized");

    const { data: buyer, error: buyerError } = await db
      .from("buyer_profiles")
      .select("id, is_kyc_verified")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (buyerError) throw buyerError;
    if (!buyer || !buyer.is_kyc_verified) return fail(req, 403, "forbidden");

    const { data: deal, error: dealError } = await db
      .from("deal_requests")
      .select("id, status, pii_vault_id")
      .eq("id", body.dealId)
      .eq("buyer_id", buyer.id)
      .maybeSingle();
    if (dealError) throw dealError;
    if (!deal) return fail(req, 404, "not_found");

    if (action === "contact") {
      if (deal.status !== "MUTUAL_ACCEPTED") return fail(req, 403, "not_accepted");
      const { data: vault, error: vaultError } = await db
        .from("user_pii_vault")
        .select("phone_ciphertext, phone_iv")
        .eq("id", deal.pii_vault_id)
        .single();
      if (vaultError) throw vaultError;
      const phone = await decryptPhone(vault.phone_ciphertext, vault.phone_iv);
      return json(req, 200, { dealId: deal.id, farmerPhone: phone });
    }

    if (deal.status !== "PENDING") return fail(req, 409, "already_decided");
    const nextStatus = action === "accept" ? "MUTUAL_ACCEPTED" : "DECLINED";
    // Conditional update guards against two buyers' clicks racing (status must still be PENDING).
    const { data: updated, error: updateError } = await db
      .from("deal_requests")
      .update({ status: nextStatus })
      .eq("id", deal.id)
      .eq("status", "PENDING")
      .select("id, status, responded_at")
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) return fail(req, 409, "already_decided");
    return json(req, 200, { deal: updated });
  } catch (err) {
    console.error("buyer-deal error", err instanceof ConfigError ? err.message : err);
    return fail(req, 503, "service_unavailable");
  }
});
