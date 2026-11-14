/**
 * FasalNiti voice assistant (Sarvam AI: Saaras speech-to-text, sarvam-105b answers, Bulbul voices).
 * See ../_shared/voiceHandler.ts for the request shapes. The SARVAM_API_KEY secret stays here.
 * Optional per-IP rate limit when Upstash is configured (protects your Sarvam credits).
 */
import { clientIp, corsHeaders, fail, json, preflight } from "../_shared/http.ts";
import { MINUTE, allow } from "../_shared/ratelimit.ts";
import { handleVoiceRequest } from "../_shared/voiceHandler.ts";

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  try {
    if (Deno.env.get("UPSTASH_REDIS_REST_URL") && !(await allow(`voice:ip:${clientIp(req)}`, 60, 15 * MINUTE))) {
      return fail(req, 429, "rate_limited");
    }
    const result = await handleVoiceRequest(req, Deno.env.get("SARVAM_API_KEY"));
    return json(req, result.status, result.body);
  } catch (err) {
    console.error("voice-assistant error", err instanceof Error ? err.message : err);
    return new Response(JSON.stringify({ error: "service_unavailable" }), {
      status: 503,
      headers: { ...corsHeaders(req), "Content-Type": "application/json" },
    });
  }
});
