/**
 * Request handling for the voice assistant, shared by the Supabase Edge Function
 * (`voice-assistant`) and the local `next dev` route, so both behave identically.
 *
 *   multipart/form-data { file, language }          → { transcript }
 *   JSON { type: "status" }                          → { enabled }
 *   JSON { type: "reply", language, turns, facts }   → { reply, audios, audioError? }   (answer + voice in one call)
 *   JSON { type: "answer", language, turns, facts }  → { reply }                         (text only, ~1 s)
 *   JSON { type: "speak", language, text }           → { audios, voice }                 (one sentence/chunk)
 *   JSON { type: "understand", text }                → { understood }                    (quantity + places said)
 * The app uses "answer" then "speak" per sentence in parallel, so the text shows at once and the
 * voice starts with the first sentence instead of waiting for the whole answer.
 *
 * The Sarvam key is passed in by the caller from a server-only environment variable.
 */
import {
  NO_FIGURE,
  SarvamError,
  chat,
  dropSentencesWith,
  factNames,
  isVoiceLanguage,
  repairMixedScript,
  speak,
  systemPrompt,
  transcribe,
  understand,
  ungroundedNumbers,
  type AssistantFacts,
  type ChatTurn,
  type SarvamOptions,
  type VoiceLanguage,
} from "./sarvam.ts";

const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // ~30 s of compressed speech is far below this
const MAX_TURNS = 40; // ~20 exchanges: a long conversation keeps its memory
const MAX_TURN_CHARS = 800;
const MAX_FACTS_CHARS = 16000; // area mandis + every state's summary fit comfortably

export interface VoiceResult {
  status: number;
  body: Record<string, unknown>;
}

const err = (status: number, code: string): VoiceResult => ({ status, body: { error: code } });

function errorResult(e: unknown): VoiceResult {
  if (e instanceof SarvamError) {
    const status = e.code === "not_configured" ? 503 : e.code === "rate_limited" ? 429 : e.code === "no_credits" ? 402 : 502;
    return err(status, e.code);
  }
  return err(500, "internal");
}

function validTurns(value: unknown): ChatTurn[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_TURNS) return null;
  const turns: ChatTurn[] = [];
  for (const t of value) {
    if (!t || typeof t !== "object") return null;
    const { role, content } = t as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > MAX_TURN_CHARS) return null;
    turns.push({ role, content: trimmed });
  }
  // The conversation must end with the farmer's question.
  return turns[turns.length - 1].role === "user" ? turns : null;
}

/**
 * The AI's answer, checked so every figure in it comes from the facts or the conversation:
 * one retry with the invented figures named; if they persist, those sentences are dropped.
 */
async function groundedAnswer(language: VoiceLanguage, facts: AssistantFacts, turns: ChatTurn[], o: SarvamOptions): Promise<string> {
  const ask = async (extra = "") => repairMixedScript(await chat(systemPrompt(language, facts) + extra, turns, o), factNames(facts));
  const first = await ask();
  const bad = ungroundedNumbers(first, facts, turns);
  if (!bad.length) return first;
  console.warn(`[voice] ungrounded figures in draft (${bad.length}); retrying`);
  const second = await ask(
    `\n\nYour previous draft used ${bad.join(", ")}, which is not in the facts. Answer again using only figures that appear in the facts; if the figure the farmer wants is not there, say you don't have it.`
  );
  const still = ungroundedNumbers(second, facts, turns);
  if (!still.length) return second;
  console.warn(`[voice] ungrounded figures after retry (${still.length}); dropping those sentences`);
  return dropSentencesWith(second, still) || NO_FIGURE[language];
}

export async function handleVoiceRequest(req: Request, apiKey: string | undefined, fetchImpl?: typeof fetch): Promise<VoiceResult> {
  const o: SarvamOptions = { apiKey, fetchImpl };
  const type = req.headers.get("content-type") ?? "";

  // ---- Speech-to-text ----
  if (type.startsWith("multipart/form-data")) {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return err(400, "bad_request");
    }
    const file = form.get("file");
    const language = form.get("language");
    if (!(file instanceof Blob) || !isVoiceLanguage(language)) return err(400, "bad_request");
    if (file.size === 0 || file.size > MAX_AUDIO_BYTES) return err(413, "audio_too_large");
    const name = file instanceof File && file.name ? file.name : "speech.webm";
    try {
      return { status: 200, body: { transcript: await transcribe(file, name, language, o) } };
    } catch (e) {
      return errorResult(e);
    }
  }

  // ---- JSON actions ----
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return err(400, "bad_request");
  }
  if (!body || typeof body !== "object") return err(400, "bad_request");

  if (body.type === "status") return { status: 200, body: { enabled: Boolean(apiKey) } };

  if (body.type === "understand") {
    if (typeof body.text !== "string" || !body.text.trim() || body.text.length > MAX_TURN_CHARS) return err(400, "bad_request");
    try {
      return { status: 200, body: { understood: await understand(body.text.trim(), o) } };
    } catch (e) {
      return errorResult(e);
    }
  }

  if (body.type === "speak") {
    if (!isVoiceLanguage(body.language) || typeof body.text !== "string") return err(400, "bad_request");
    const text = body.text.trim();
    if (!text || text.length > 600) return err(400, "bad_request");
    try {
      const { audios, voice } = await speak(text, body.language, o);
      return { status: 200, body: { audios, voice } };
    } catch (e) {
      return errorResult(e);
    }
  }

  if (body.type === "reply" || body.type === "answer") {
    if (!isVoiceLanguage(body.language)) return err(400, "bad_request");
    const turns = validTurns(body.turns);
    if (!turns) return err(400, "bad_request");
    const factsJson = JSON.stringify(body.facts ?? {});
    if (factsJson.length > MAX_FACTS_CHARS) return err(413, "facts_too_large");
    const facts = JSON.parse(factsJson) as AssistantFacts;

    let reply: string;
    try {
      reply = await groundedAnswer(body.language, facts, turns, o);
    } catch (e) {
      return errorResult(e);
    }
    if (body.type === "answer") return { status: 200, body: { reply } };
    // If only the voice fails, still return the text answer (the app can read it with the browser voice).
    try {
      const { audios, voice } = await speak(reply, body.language, o);
      return { status: 200, body: { reply, audios, voice } };
    } catch (e) {
      return { status: 200, body: { reply, audios: [], audioError: e instanceof SarvamError ? e.code : "internal" } };
    }
  }

  return err(400, "bad_request");
}
