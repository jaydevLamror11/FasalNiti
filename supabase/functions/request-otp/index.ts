/**
 * POST { farmerPhone }  →  sends a 6-digit OTP by SMS.
 * Rate limits (Upstash, sliding window, fail-closed):
 *   - max 3 OTPs per phone number per 15 minutes  (stops SMS pumping)
 *   - max 10 OTP requests per IP per 15 minutes
 */
import { ConfigError, clientIp, fail, json, preflight, readStrictBody } from "../_shared/http.ts";
import { hmacPhone } from "../_shared/crypto.ts";
import { MINUTE, allow } from "../_shared/ratelimit.ts";
import { sendOtp } from "../_shared/otp.ts";
import { normaliseIndianPhone } from "../_shared/validate.ts";

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    const body = await readStrictBody(req, ["farmerPhone"]);
    if (!body) return fail(req, 400, "bad_request");

    const phone = normaliseIndianPhone(body.farmerPhone);
    if (!phone) return fail(req, 400, "invalid_phone");

    const phoneKey = await hmacPhone(phone); // never use the raw phone in Redis keys
    if (!(await allow(`otp:ip:${clientIp(req)}`, 10, 15 * MINUTE))) return fail(req, 429, "rate_limited");
    if (!(await allow(`otp:phone:${phoneKey}`, 3, 15 * MINUTE))) return fail(req, 429, "rate_limited");

    if (!(await sendOtp(phone))) return fail(req, 502, "otp_send_failed");
    return json(req, 200, { ok: true });
  } catch (err) {
    console.error("request-otp error", err instanceof ConfigError ? err.message : err);
    return fail(req, 503, "service_unavailable");
  }
});
