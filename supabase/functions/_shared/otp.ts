import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { requireEnv } from "./http.ts";

/**
 * OTP provider, chosen with the OTP_PROVIDER secret:
 *
 *  "supabase" (default) — Supabase Auth phone OTP. Uses the SMS provider configured in the
 *     Supabase dashboard (and supports Supabase's free test phone numbers). Supabase Auth stores
 *     the phone in auth.users, so after a successful check we delete that temporary auth user.
 *
 *  "twilio_verify" — Twilio Verify API directly. Recommended for launch: the phone number is
 *     never stored by FasalNiti except encrypted in user_pii_vault.
 */
type Provider = "supabase" | "twilio_verify";

function provider(): Provider {
  const value = Deno.env.get("OTP_PROVIDER") ?? "supabase";
  if (value !== "supabase" && value !== "twilio_verify") throw new Error(`Unknown OTP_PROVIDER: ${value}`);
  return value;
}

function supabaseAuth() {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function supabaseAdmin() {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function twilio(path: string, params: Record<string, string>) {
  const sid = requireEnv("TWILIO_ACCOUNT_SID");
  const token = requireEnv("TWILIO_AUTH_TOKEN");
  const service = requireEnv("TWILIO_VERIFY_SERVICE_SID");
  const res = await fetch(`https://verify.twilio.com/v2/Services/${service}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
  });
  return { ok: res.ok, status: res.status, data: (await res.json().catch(() => ({}))) as { status?: string } };
}

/** Send an OTP by SMS. Returns false if the provider rejected the request. */
export async function sendOtp(phoneE164: string): Promise<boolean> {
  if (provider() === "twilio_verify") {
    const res = await twilio("Verifications", { To: phoneE164, Channel: "sms" });
    if (!res.ok) console.error("twilio send failed", res.status);
    return res.ok;
  }
  const { error } = await supabaseAuth().auth.signInWithOtp({ phone: phoneE164, options: { shouldCreateUser: true } });
  if (error) console.error("supabase otp send failed", error.status, error.code);
  return !error;
}

/** Check an OTP. Returns true only if the code is correct for this phone. */
export async function verifyOtp(phoneE164: string, code: string): Promise<boolean> {
  if (provider() === "twilio_verify") {
    const res = await twilio("VerificationCheck", { To: phoneE164, Code: code });
    return res.ok && res.data.status === "approved";
  }
  const { data, error } = await supabaseAuth().auth.verifyOtp({ phone: phoneE164, token: code, type: "sms" });
  if (error || !data.user) return false;
  // We only needed proof of phone ownership — remove the auth user so the plain phone isn't kept.
  const { error: deleteError } = await supabaseAdmin().auth.admin.deleteUser(data.user.id);
  if (deleteError) console.error("could not delete temporary auth user", deleteError.status);
  return true;
}
