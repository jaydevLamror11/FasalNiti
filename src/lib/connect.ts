"use client";

import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** Error codes returned by the Edge Functions that the UI explains to the farmer. */
const KNOWN_ERRORS = [
  "invalid_phone",
  "rate_limited",
  "otp_send_failed",
  "invalid_otp",
  "offer_unavailable",
  "quantity_out_of_range",
] as const;
export type ConnectErrorCode = (typeof KNOWN_ERRORS)[number] | "generic";

export interface LockedDeal {
  id: string;
  status: string;
  buyerName: string;
  quantityQuintals: number;
  quotedPrice: number;
  netInHand: number;
  createdAt: string;
}

type Result<T> = { ok: true; data: T } | { ok: false; error: ConnectErrorCode };

async function call<T>(fn: string, body: Record<string, unknown>): Promise<Result<T>> {
  if (!supabase) return { ok: false, error: "generic" };
  try {
    const { data, error } = await supabase.functions.invoke(fn, { body });
    if (!error) return { ok: true, data: data as T };
    let code: string | undefined;
    if (error instanceof FunctionsHttpError) {
      code = ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error;
    }
    return { ok: false, error: (KNOWN_ERRORS as readonly string[]).includes(code ?? "") ? (code as ConnectErrorCode) : "generic" };
  } catch {
    return { ok: false, error: "generic" };
  }
}

/** 10-digit Indian mobile number (what the farmer types) → +91 E.164, or null. */
export function toIndianE164(input: string): string | null {
  const digits = input.replace(/\D/g, "").replace(/^(91|0)(?=[6-9]\d{9}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

export function requestOtp(farmerPhone: string) {
  return call<{ ok: true }>("request-otp", { farmerPhone });
}

/**
 * The official connect request. The body is built field by field so that ONLY these four
 * values ever leave the device — never prices, costs or the farmer's own custom buyers.
 * The server looks up the offer itself and computes the locked amount.
 */
export function connectBuyer(input: { offerId: string; quantityQuintals: number; farmerPhone: string; otpCode: string }) {
  return call<{ deal: LockedDeal; duplicate: boolean }>("connect-buyer", {
    offerId: input.offerId,
    quantityQuintals: Math.round(input.quantityQuintals * 100) / 100,
    farmerPhone: input.farmerPhone,
    otpCode: input.otpCode,
  });
}
