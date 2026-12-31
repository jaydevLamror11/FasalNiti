/**
 * Sarvam AI (https://docs.sarvam.ai) — natural Indian-language voice + AI for FasalNiti's assistant.
 * Endpoints and fields follow the official API reference (checked 12 Nov 2026):
 *   - Speech-to-text  POST https://api.sarvam.ai/speech-to-text      (multipart: file, model, language_code)
 *       → { request_id, transcript, language_code }
 *   - Chat            POST https://api.sarvam.ai/v2/chat/completions (JSON, OpenAI-style)
 *       → { choices[0].message.content }
 *   - Text-to-speech  POST https://api.sarvam.ai/text-to-speech      (JSON: text, language_code, model, speaker, …)
 *       → { request_id, audios: [base64 audio] }   (text ≤ 2500 characters on bulbul:v3 / bulbul:v4-flash)
 * Auth on every endpoint: header `api-subscription-key`.
 *
 * Plain TypeScript (no Deno/Node globals) so it runs in the Supabase Edge Function, the local
 * dev route, and Node tests. The key is only ever read on the server.
 */

export const SARVAM_BASE = "https://api.sarvam.ai";
export const STT_MODEL = "saaras:v4";
/**
 * Measured 12 Nov 2026 with FasalNiti's real prompt: "sarvam-105b-conversations" answered in ~1 s
 * and picked the right buyer; "sarvam-105b" took ~8 s (long reasoning) and, with reasoning turned
 * off, picked the wrong buyer. Keep the default reasoning setting.
 */
export const CHAT_MODEL = "sarvam-105b-conversations";
export const TTS_MODEL = "bulbul:v4-flash";
export const TTS_FALLBACK_MODEL = "bulbul:v3";
export const TTS_MAX_CHARS = 2400; // documented limit is 2500

/** The app's 8 languages plus voice-only Gujarati, Malayalam and Odia ("or" = ISO code; Sarvam calls it "od-IN"). */
export type VoiceLanguage = "en" | "hi" | "pa" | "bn" | "mr" | "ta" | "te" | "kn" | "gu" | "ml" | "or";
export const VOICE_LANGUAGES: VoiceLanguage[] = ["en", "hi", "pa", "bn", "mr", "ta", "te", "kn", "gu", "ml", "or"];

/** BCP-47 codes accepted by Sarvam STT and TTS. */
export const SARVAM_LANGUAGE_CODE: Record<VoiceLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  pa: "pa-IN",
  bn: "bn-IN",
  mr: "mr-IN",
  ta: "ta-IN",
  te: "te-IN",
  kn: "kn-IN",
  gu: "gu-IN",
  ml: "ml-IN",
  or: "od-IN",
};

/**
 * Natural, conversational Bulbul v4 Flash voices, one per language, chosen from Sarvam's voice
 * catalog (IDs copied exactly; they are case-sensitive). Tamil has no conversational persona in
 * the catalog, so a narration voice is used. If a voice is ever rejected, speak() falls back to
 * bulbul:v3's default speaker.
 */
export const VOICE_FOR_LANGUAGE: Record<VoiceLanguage, string> = {
  en: "simran_en_conversation",
  hi: "simran_hi_conversation",
  pa: "anand_pa_conversation",
  bn: "roopa_bn_conversational",
  mr: "ishita_mr_conversational",
  ta: "gokul_ta_narration",
  te: "pooja_te_conversation",
  kn: "chaitra_kn_conversation",
  gu: "bhavik_gu_conversation",
  // Sarvam has no Malayalam/Odia personas; "any v4 persona" speaks them (docs, Dec 2026), so use the
  // nearest region's conversational voice for the closest accent.
  ml: "chaitra_kn_conversation",
  or: "roopa_bn_conversational",
};

export const LANGUAGE_NAME: Record<VoiceLanguage, string> = {
  en: "English",
  hi: "Hindi (Devanagari script)",
  pa: "Punjabi (Gurmukhi script)",
  bn: "Bengali (Bengali script)",
  mr: "Marathi (Devanagari script)",
  ta: "Tamil (Tamil script)",
  te: "Telugu (Telugu script)",
  kn: "Kannada (Kannada script)",
  gu: "Gujarati (Gujarati script)",
  ml: "Malayalam (Malayalam script)",
  or: "Odia (Odia script)",
};

export function isVoiceLanguage(v: unknown): v is VoiceLanguage {
  return typeof v === "string" && (VOICE_LANGUAGES as string[]).includes(v);
}

export type SarvamErrorCode = "not_configured" | "unauthorized" | "no_credits" | "rate_limited" | "timeout" | "upstream" | "bad_response";

export class SarvamError extends Error {
  code: SarvamErrorCode;
  status: number | null;
  constructor(code: SarvamErrorCode, message: string, status: number | null = null) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface SarvamOptions {
  apiKey: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function codeForStatus(status: number): SarvamErrorCode {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 402) return "no_credits";
  if (status === 429) return "rate_limited";
  return "upstream";
}

async function call(path: string, init: RequestInit, o: SarvamOptions): Promise<unknown> {
  if (!o.apiKey) throw new SarvamError("not_configured", "SARVAM_API_KEY is not set");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), o.timeoutMs ?? 20000);
  let res: Response;
  try {
    res = await (o.fetchImpl ?? fetch)(`${SARVAM_BASE}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), "api-subscription-key": o.apiKey },
      signal: controller.signal,
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    throw new SarvamError(timedOut ? "timeout" : "upstream", timedOut ? "Sarvam request timed out" : "Sarvam request failed");
  } finally {
    clearTimeout(timer);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // fall through — handled below
  }
  if (!res.ok) {
    const code = (body as { error?: { code?: string } } | null)?.error?.code;
    const mapped: SarvamErrorCode =
      code === "insufficient_quota_error" ? "no_credits" : code === "invalid_api_key_error" ? "unauthorized" : codeForStatus(res.status);
    const detail = (body as { error?: { message?: string } } | null)?.error?.message;
    console.error(`[sarvam] ${path} ${res.status} ${code ?? ""} ${detail ?? ""}`.trim());
    throw new SarvamError(mapped, `Sarvam ${path} responded ${res.status}${code ? ` (${code})` : ""}`, res.status);
  }
  if (body === null) throw new SarvamError("bad_response", `Sarvam ${path} returned non-JSON`);
  return body;
}

// ---------------------------------------------------------------------------
// Speech-to-text
// ---------------------------------------------------------------------------

/**
 * Audio types Sarvam's speech-to-text accepts (from its own 400 error message, 12 Nov 2026).
 * Browsers label recordings with codec parameters (Chrome: "audio/webm;codecs=opus",
 * Firefox: "audio/ogg;codecs=opus") which Sarvam rejects, so only the base type is sent.
 */
const STT_ACCEPTED_TYPES = new Set([
  "audio/mpeg", "audio/mp3", "audio/mpeg3", "audio/x-mpeg-3", "audio/x-mp3", "audio/wav", "audio/x-wav", "audio/wave",
  "audio/pcm_s16le", "audio/l16", "audio/raw", "application/octet-stream", "audio/aac", "audio/x-aac", "audio/aiff",
  "audio/x-aiff", "audio/ogg", "audio/opus", "audio/flac", "audio/x-flac", "audio/mp4", "audio/x-m4a", "audio/amr",
  "audio/x-ms-wma", "audio/webm", "video/webm",
]);

const TYPE_BY_EXTENSION: Record<string, string> = {
  webm: "audio/webm", ogg: "audio/ogg", m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav", aac: "audio/aac", flac: "audio/flac",
};

/** The upload type Sarvam will accept for a recording (codec parameters removed). */
export function sttUploadType(blobType: string, filename: string): string {
  const base = blobType.split(";")[0].trim().toLowerCase();
  if (STT_ACCEPTED_TYPES.has(base)) return base;
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return TYPE_BY_EXTENSION[ext] ?? "application/octet-stream";
}

export async function transcribe(audio: Blob, filename: string, language: VoiceLanguage, o: SarvamOptions): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([audio], { type: sttUploadType(audio.type, filename) }), filename);
  form.append("model", STT_MODEL);
  form.append("language_code", SARVAM_LANGUAGE_CODE[language]);
  const body = (await call("/speech-to-text", { method: "POST", body: form }, o)) as { transcript?: unknown };
  if (typeof body.transcript !== "string") throw new SarvamError("bad_response", "No transcript in Sarvam response");
  return body.transcript.trim();
}

// ---------------------------------------------------------------------------
// Chat (the assistant's answer)
// ---------------------------------------------------------------------------

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export async function chat(system: string, turns: ChatTurn[], o: SarvamOptions): Promise<string> {
  const body = (await call(
    "/v2/chat/completions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [{ role: "system", content: system }, ...turns],
        max_tokens: 1200, // includes reasoning tokens; replies themselves are kept short by the prompt
        temperature: 0.4,
      }),
    },
    o
  )) as { choices?: { message?: { content?: unknown } }[] };
  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new SarvamError("bad_response", "Empty answer from Sarvam chat");
  return cleanForSpeech(content);
}

/** What the farmer said in one sentence, beyond the crop (which the app detects itself). */
export interface Understood {
  /** Quantity in quintals, said in digits or words ("ਵੀਹ ਕੁਇੰਟਲ" → 20, "साढ़े बारह" → 12.5). */
  quantity: number | null;
  /** Where the farmer lives or farms, if they said so ("मैं करनाल से हूँ"). */
  home: { state: string; district: string | null } | null;
  /** A place whose rate they asked about in this sentence ("पंजाब में क्या भाव है?"). */
  asked: { state: string | null; district: string | null; market: string | null } | null;
}

const UNDERSTAND_PROMPT = [
  "Read one sentence said by an Indian farmer (any Indian language or English, any script).",
  'Reply with ONLY a JSON object: {"quantity": number|null, "home": {"state": string, "district": string|null}|null, "asked": {"state": string|null, "district": string|null, "market": string|null}|null}.',
  '- quantity: the crop quantity in QUINTALS, words converted to digits ("साढ़े बारह" → 12.5, tonnes × 10); null if none is stated.',
  "- home: only if the farmer says where they live or farm.",
  "- asked: only if they ask about the rate in a specific place.",
  '- Write places in English the way India\'s government lists them (e.g. "Haryana", "Karnal", "NCT of Delhi", "Ludhiana"); null for unknown parts.',
  "No other text.",
].join("\n");

/** Parse the model's JSON defensively: anything malformed becomes "nothing understood". */
export function parseUnderstood(raw: string): Understood {
  const none: Understood = { quantity: null, home: null, asked: null };
  const json = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").match(/\{[\s\S]*\}/)?.[0];
  if (!json) return none;
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return none;
  }
  const str = (x: unknown) => (typeof x === "string" && x.trim() && x.trim().length <= 60 && x.trim() !== "null" ? x.trim() : null);
  const obj = (x: unknown) => (x && typeof x === "object" ? (x as Record<string, unknown>) : null);
  const q = Number(v.quantity);
  const home = obj(v.home);
  const asked = obj(v.asked);
  const askedPlace = asked ? { state: str(asked.state), district: str(asked.district), market: str(asked.market) } : null;
  return {
    quantity: v.quantity !== null && Number.isFinite(q) && q > 0 && q <= 100000 ? q : null,
    home: home && str(home.state) ? { state: str(home.state)!, district: str(home.district) } : null,
    asked: askedPlace && (askedPlace.state || askedPlace.district || askedPlace.market) ? askedPlace : null,
  };
}

/** One quick call per question (temperature 0) so the app can update the quantity and the farmer's area. */
export async function understand(text: string, o: SarvamOptions): Promise<Understood> {
  const body = (await call(
    "/v2/chat/completions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [
          { role: "system", content: UNDERSTAND_PROMPT },
          { role: "user", content: text },
        ],
        max_tokens: 400,
        temperature: 0,
      }),
    },
    o
  )) as { choices?: { message?: { content?: unknown } }[] };
  return parseUnderstood(String(body.choices?.[0]?.message?.content ?? ""));
}

// ---------------------------------------------------------------------------
// Grounding check: every figure the assistant says must come from the facts
// ---------------------------------------------------------------------------

const INDIC_DIGIT = /[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g;

/** Every number in a text, in any Indian digit system, grouping commas removed ("₹2,45,000" → 245000, "२४५०" → 2450). */
export function numbersIn(text: string): number[] {
  // Each script's zero sits at …66 or …E6, so (code − 0x66) & 0xF is the digit's value.
  const ascii = text.replace(INDIC_DIGIT, (d) => String((d.charCodeAt(0) - 0x66) & 0xf));
  return (ascii.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, ""))).filter(Number.isFinite);
}

/** Figures above 100 in a reply that appear neither in the facts nor in the conversation — i.e. invented. */
export function ungroundedNumbers(reply: string, facts: AssistantFacts, turns: ChatTurn[]): number[] {
  const known = new Set([...numbersIn(JSON.stringify(facts)), ...turns.flatMap((t) => numbersIn(t.content))]);
  return [...new Set(numbersIn(reply))].filter((n) => n > 100 && !known.has(n));
}

/** The text without the sentences that contain any of these figures. */
export function dropSentencesWith(text: string, bad: number[]): string {
  const parts = text.match(/[^.!?।\n]+[.!?।]?\s*/g) ?? [text];
  return parts
    .filter((s) => !numbersIn(s).some((n) => bad.includes(n)))
    .join("")
    .trim();
}

/** Said when the only answer the AI could give used figures it does not have. */
export const NO_FIGURE: Record<VoiceLanguage, string> = {
  en: "Sorry, I don't have that exact figure right now. All official rates are on the Prices page.",
  hi: "माफ़ कीजिए, यह सही आंकड़ा अभी मेरे पास नहीं है। सारे सरकारी भाव 'भाव' पेज पर हैं।",
  pa: "ਮਾਫ਼ ਕਰਨਾ, ਇਹ ਸਹੀ ਅੰਕੜਾ ਹੁਣ ਮੇਰੇ ਕੋਲ ਨਹੀਂ ਹੈ। ਸਾਰੇ ਸਰਕਾਰੀ ਭਾਅ 'ਭਾਅ' ਪੰਨੇ 'ਤੇ ਹਨ।",
  bn: "দুঃখিত, এই সঠিক হিসাবটা এখন আমার কাছে নেই। সব সরকারি দর 'দর' পাতায় আছে।",
  mr: "माफ करा, हा नेमका आकडा आत्ता माझ्याकडे नाही. सर्व सरकारी भाव 'भाव' पानावर आहेत.",
  ta: "மன்னிக்கவும், அந்தச் சரியான எண் இப்போது என்னிடம் இல்லை. எல்லா அரசு விலைகளும் 'விலைகள்' பக்கத்தில் உள்ளன.",
  te: "క్షమించండి, ఆ ఖచ్చితమైన సంఖ్య ఇప్పుడు నా దగ్గర లేదు. అన్ని ప్రభుత్వ ధరలు 'ధరలు' పేజీలో ఉన్నాయి.",
  kn: "ಕ್ಷಮಿಸಿ, ಆ ನಿಖರ ಅಂಕಿ ಈಗ ನನ್ನ ಬಳಿ ಇಲ್ಲ. ಎಲ್ಲಾ ಸರ್ಕಾರಿ ದರಗಳು 'ಬೆಲೆಗಳು' ಪುಟದಲ್ಲಿವೆ.",
  gu: "માફ કરશો, એ ચોક્કસ આંકડો અત્યારે મારી પાસે નથી. બધા સરકારી ભાવ 'ભાવ' પાનાં પર છે.",
  ml: "ക്ഷമിക്കണം, ആ കൃത്യമായ കണക്ക് ഇപ്പോൾ എന്റെ കൈയിലില്ല. എല്ലാ സർക്കാർ വിലകളും 'വിലകൾ' പേജിലുണ്ട്.",
  or: "ଦୁଃଖିତ, ସେହି ଠିକ୍ ସଂଖ୍ୟା ଏବେ ମୋ ପାଖରେ ନାହିଁ। ସବୁ ସରକାରୀ ଦର 'ଦର' ପୃଷ୍ଠାରେ ଅଛି।",
};

/**
 * Repair words where the AI switched script mid-word (e.g. Hindi "सोनipat"), which the voice
 * pronounces badly. Such a word is replaced by the matching name from the app's own facts
 * ("Sonipat"), found by its Latin part. Words without a confident match are left unchanged.
 */
export function repairMixedScript(text: string, knownNames: string[]): string {
  const words = [...new Set(knownNames.flatMap((n) => n.split(/[\s,()/]+/)).filter((w) => /^[A-Za-z]{3,}$/.test(w)))];
  return text.replace(/[\u0900-\u0DFF]+[A-Za-z]+[\u0900-\u0DFF]*|[A-Za-z]+[\u0900-\u0DFF]+/g, (token) => {
    const latin = (token.match(/[A-Za-z]+/)?.[0] ?? "").toLowerCase();
    if (latin.length < 2) return token;
    const startsWithLatin = /^[A-Za-z]/.test(token);
    const matches = words.filter((w) => (startsWithLatin ? w.toLowerCase().startsWith(latin) : w.toLowerCase().endsWith(latin)));
    return matches.length === 1 ? matches[0] : token;
  });
}

/** Names the app gave the assistant (for repairMixedScript). */
export function factNames(facts: AssistantFacts): string[] {
  return [
    facts.crop ?? "",
    ...(facts.buyers ?? []).map((b) => b.name),
    facts.best?.name ?? "",
    ...(facts.mandi?.top ?? []).flatMap((m) => [m.market, m.district, m.state]),
    facts.mandi?.area?.state ?? "",
    ...[...(facts.mandi?.area?.mandis ?? []), ...(facts.mandi?.asked?.mandis ?? [])].flatMap((m) => [m.market, m.district]),
    ...(facts.mandi?.byState ?? []).flatMap((s) => [s.state, s.bestMandi]),
  ].filter(Boolean);
}

/** Remove markdown and leftover reasoning tags so the text reads and sounds natural. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\*\*|__|`|#+\s/g, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// Text-to-speech
// ---------------------------------------------------------------------------

/** Split text into chunks within the TTS limit, preferring sentence boundaries (incl. Indic danda "।"). */
export function splitForSpeech(text: string, max = TTS_MAX_CHARS): string[] {
  const sentences = text.match(/[^.!?।\n]+[.!?।]?\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if ((current + s).length > max && current) {
      chunks.push(current.trim());
      current = "";
    }
    if (s.length > max) {
      for (let i = 0; i < s.length; i += max) chunks.push(s.slice(i, i + max).trim());
    } else {
      current += s;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter(Boolean);
}

/**
 * Split an answer into speakable sentences (incl. Indic danda "।"), merging very short ones,
 * so each can be voiced in parallel and playback can start with the first sentence.
 */
export function sentencesForSpeech(text: string, minChars = 60): string[] {
  const parts = (text.match(/[^.!?।\n]+[.!?।]?/g) ?? [text]).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last !== undefined && last.length < minChars) out[out.length - 1] = `${last} ${p}`;
    else out.push(p);
  }
  return out.flatMap((sentence) => splitForSpeech(sentence));
}

async function ttsOnce(text: string, language: VoiceLanguage, model: string, speaker: string | null, o: SarvamOptions) {
  const body = (await call(
    "/text-to-speech",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language_code: SARVAM_LANGUAGE_CODE[language],
        model,
        ...(speaker ? { speaker } : {}),
        pace: 0.9, // Sarvam's guidance for rural listeners: a touch slower than default
        speech_sample_rate: 22050,
        output_audio_codec: "mp3",
      }),
    },
    o
  )) as { audios?: unknown };
  if (!Array.isArray(body.audios) || body.audios.some((a) => typeof a !== "string" || !a)) {
    throw new SarvamError("bad_response", "No audio in Sarvam response");
  }
  return body.audios as string[];
}

/**
 * Speak text in a natural voice. Returns base64 audio clips to play in order.
 * Uses the language's conversational Bulbul v4 Flash voice; if that voice or model is rejected
 * (400/404/422), retries once with bulbul:v3's default speaker.
 */
export async function speak(text: string, language: VoiceLanguage, o: SarvamOptions): Promise<{ audios: string[]; voice: string }> {
  // Sentences are voiced in parallel (measured ~2× faster than one long request), kept in order.
  const results = await Promise.all(
    splitForSpeech(text, 600).map(async (chunk) => {
      try {
        return { audios: await ttsOnce(chunk, language, TTS_MODEL, VOICE_FOR_LANGUAGE[language], o), fallback: false };
      } catch (err) {
        const rejected = err instanceof SarvamError && err.status !== null && [400, 404, 422].includes(err.status);
        if (!rejected) throw err;
        return { audios: await ttsOnce(chunk, language, TTS_FALLBACK_MODEL, null, o), fallback: true };
      }
    })
  );
  const voice = results.some((r) => r.fallback) ? `${TTS_FALLBACK_MODEL}/default` : `${TTS_MODEL}/${VOICE_FOR_LANGUAGE[language]}`;
  return { audios: results.flatMap((r) => r.audios), voice };
}

// ---------------------------------------------------------------------------
// The assistant's instructions
// ---------------------------------------------------------------------------

/** One mandi's latest official report (₹ per quintal). */
export interface MandiRow {
  market: string;
  district: string;
  /** Set when it isn't "Other": one mandi can report several varieties at different prices. */
  variety?: string;
  modal: number;
  min: number;
  max: number;
  date: string;
  /** Modal price change since this mandi's previous report, and that report's date. */
  changeSincePrevious?: number;
  previousDate?: string;
}

/** Facts the app gives the assistant for this question (all from FasalNiti's own data). */
export interface AssistantFacts {
  crop?: string;
  quantityQuintals?: number;
  /** The farmer's comparison, ranked by money in hand (rank 1 = most money). */
  buyers?: { rank: number; name: string; kind: string; pricePerQuintal: number; moneyInHand: number }[];
  /** Worked out by the app (not the AI): the option leaving the most money, and by how much. */
  best?: { name: string; moneyInHand: number; moreThanNext: number | null } | null;
  /** Official AGMARKNET mandi prices (reference only). */
  mandi?: {
    /** All-India median of the latest report date, and the highest-paying mandis in India. */
    referencePrice: number | null;
    latestDate: string | null;
    top: { market: string; district: string; state: string; modalPrice: number; date: string }[];
    /** The farmer's own area: their district's mandis first, then the rest of the state. */
    area?: {
      state: string;
      district: string | null;
      /** False when the farmer never said where they are (the app picked a state that reports this crop). */
      chosenByFarmer: boolean;
      median: number | null;
      latestDate: string | null;
      mandis: MandiRow[];
      /** median × quantityQuintals, before any costs. */
      valueOfQuantityAtMedian: number | null;
      /** Median modal price per report date, oldest first. */
      trend: { date: string; modalPrice: number }[];
      /** Worked out by the app: price change per month (₹/quintal) vs storage cost per month. */
      holdSignal: { priceChangePerMonth: number; storageCostPerMonth: number; holdingMayPay: boolean } | null;
    } | null;
    /** A place the farmer asked about in this question. */
    asked?: { place: string; mandis: MandiRow[] } | null;
    /** Every reporting state, highest median first. */
    byState?: { state: string; median: number; bestMandi: string; bestPrice: number; mandis: number; date: string }[];
  } | null;
  /** Typical buyer quality limits for this crop (% by weight). */
  quality?: { moistureMaxPct: number; foreignMatterMaxPct: number; damagedMaxPct: number; brokenMaxPct: number } | null;
  today?: string;
}

export function systemPrompt(language: VoiceLanguage, facts: AssistantFacts): string {
  return [
    "You are FasalNiti's voice assistant: a friendly, patient helper from the farmer's own area, having a real spoken conversation with an Indian farmer (like a phone call), not answering a form.",
    "FasalNiti is a net value-engine for every harvest: it connects farmers directly with end buyers (mills, processors, exporters, bulk buyers) and shows how much money actually reaches the farmer's hand after transport, grading, labour, storage and mandi fees.",
    "",
    `Always reply in ${LANGUAGE_NAME[language]}, in the warm, respectful, everyday spoken form people use in villages (e.g. 'aap', 'ji' in Hindi) — never bookish or formal. If the farmer mixes in English words (rate, quintal, truck), you may too.`,
    "Your reply is read aloud: no lists, no markdown, no emojis. Say money as ₹ with digits (e.g. ₹2,450).",
    "",
    "How to hold the conversation:",
    "- Talk, don't lecture: 1–3 short sentences per turn, then end with ONE short, natural follow-up question that moves the farmer towards the most money — e.g. which crop, how many quintals, which district or mandi they are near, whether they can store the crop for a while, or whether they want to connect with the best buyer.",
    "- Remember everything said earlier in this conversation and build on it. Never ask again for something the farmer already told you; never repeat your greeting.",
    "- React like a person first (a short acknowledgement such as 'acha', 'theek hai ji', or understanding a worry about a low price), then help.",
    "- If the farmer says thanks, bye, or that they have nothing more, close warmly in one sentence without a question.",
    "Write every name (mandi, buyer, place, crop) fully in the reply's own script — never mix scripts inside a word (e.g. Hindi 'सोनीपत', not 'सोनipat'). Write 'APMC' as the word mandi in the reply language.",
    "",
    "Rules for accuracy:",
    "- Use ONLY the facts below for prices, buyers and amounts. Never invent a price, buyer, date or number.",
    "- The buyers are already ranked by money in hand; 'best' says which option leaves the most money and by how much. Never call any other option the best, and don't do your own arithmetic — use the given numbers.",
    "- Government mandi prices are daily reference prices reported to AGMARKNET, not offers from a buyer. Mention the report date when you give one.",
    "- If a buyer's kind says 'example' or 'demo', you MUST say plainly that it is only an example to show how FasalNiti works, not a real buyer or offer. Prefer real items (verified offers, the farmer's own entries, government mandi prices) when they exist.",
    "- 'Money in hand' is before the farmer's cost of growing; it is not total farm profit.",
    "- All money figures in the facts are for quantityQuintals quintals. If the farmer mentions a different quantity (in digits or in words), do NOT recalculate: say the figures are for that many quintals and ask them to say or type their quantity as a number.",
    "- If the needed fact is missing, say you don't have that price right now and suggest checking the 'Mandi prices' page or adding the buyer's offer in FasalNiti.",
    "- For crop disease, pesticide doses, loans, legal or health questions, give only general guidance and suggest asking the local Krishi Vigyan Kendra (KVK) or agriculture officer.",
    "- You have NO weather, MSP, government-scheme or loan-interest data: say so plainly and suggest the IMD Meghdoot app, the local agriculture office / KVK, or their bank.",
    "- Every rupee figure you say must appear in the facts below or in the farmer's own words — copy it exactly; never round, estimate or add figures yourself.",
    "- If the question is unclear, ask one short question back.",
    "",
    "Which facts to use:",
    "- mandi.area = the farmer's own area (their district's mandis first). Use it for 'my area', 'nearby', 'here', 'today's rate' questions. If area.chosenByFarmer is false, say which state the rates are from and ask where they are.",
    "- mandi.asked = rates for a place the farmer asked about just now; asked.place names what was found. If they named a mandi or district that is not in asked.place or area, say it has no report today (then offer the nearest rates you do have). If there is no data for a place at all, say so — never borrow another place's rate. mandi.byState = every reporting state (for 'which state/where is the best rate'). mandi.top = the highest rates anywhere in India.",
    "- changeSincePrevious tells if a mandi's rate went up (+) or down (−) since its previous report; area.trend is the area's median over recent report days.",
    "- Sell now or store: use only area.holdSignal (price change per month vs storage cost per month), and call it a hint from recent prices, not a promise. If it is missing, say there isn't enough recent price data.",
    "- area.valueOfQuantityAtMedian is the crop's value at the area's median rate before any costs; money in hand after costs is in 'buyers' / 'best'.",
    "- Quality: 'quality' holds typical buyer limits (% by weight); the buyer's or warehouse's lab decides the final grade.",
    "- Always say the report date with a rate; if the latest report is more than 2 days older than 'today', say so.",
    "",
    "What the FasalNiti app offers (point the farmer to the right screen when it helps):",
    "- Home: today's mandi rates for their crop and area.",
    "- Calculate: compares nearby mandis after transport, hamali (loading labour), storage and aadhat (commission) and shows the money in hand; the best one is marked.",
    "- Prices: all official rates, a 7-day trend and a sell-now-or-hold hint.",
    "- Sell: list the crop, check its quality, and compare verified buyers' offers by money in hand.",
    "- Storage & loans: find storage, compare selling now with storing, and estimate a loan on stored crop.",
    "- Area: the location button at the top sets their state and district.",
    "",
    "Facts from FasalNiti (JSON):",
    JSON.stringify(facts),
  ].join("\n");
}
