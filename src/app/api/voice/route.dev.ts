/**
 * LOCAL DEVELOPMENT ONLY — POST /api/voice (same request shapes as the `voice-assistant`
 * Edge Function; see supabase/functions/_shared/voiceHandler.ts).
 * The ".dev.ts" suffix means this route exists only under `next dev`, never in the static build.
 * SARVAM_API_KEY is read from .env.local (no NEXT_PUBLIC_ prefix) and never reaches the browser.
 */
import { handleVoiceRequest } from "../../../../supabase/functions/_shared/voiceHandler";

export async function POST(request: Request) {
  const result = await handleVoiceRequest(request, process.env.SARVAM_API_KEY);
  return Response.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
