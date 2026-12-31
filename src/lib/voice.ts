"use client";

import { FunctionsHttpError } from "@supabase/supabase-js";
import {
  parseUnderstood,
  sentencesForSpeech,
  type AssistantFacts,
  type ChatTurn,
  type Understood,
  type VoiceLanguage,
} from "../../supabase/functions/_shared/sarvam.ts";
import { supabase } from "./supabase";

export type { AssistantFacts, ChatTurn, Understood, VoiceLanguage };

/**
 * Talks to FasalNiti's voice backend (Sarvam AI: speech-to-text, AI answers, natural voices):
 *   - live site: Supabase Edge Function `voice-assistant`
 *   - next dev:  local route /api/voice
 * The Sarvam key never reaches the browser. When the backend isn't configured, callers fall
 * back to the browser's own speech features.
 */
export type VoiceErrorCode =
  | "not_configured"
  | "no_credits"
  | "rate_limited"
  | "unauthorized"
  | "timeout"
  | "network"
  | "audio_too_large"
  | "failed";

export class VoiceError extends Error {
  code: VoiceErrorCode;
  constructor(code: VoiceErrorCode) {
    super(code);
    this.code = code;
  }
}

const KNOWN: VoiceErrorCode[] = ["not_configured", "no_credits", "rate_limited", "unauthorized", "timeout", "audio_too_large"];

async function post(body: FormData | Record<string, unknown>): Promise<Record<string, unknown>> {
  try {
    if (supabase) {
      const { data, error } = await supabase.functions.invoke("voice-assistant", { body });
      if (!error) return data as Record<string, unknown>;
      let code: string | undefined;
      if (error instanceof FunctionsHttpError) code = ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error;
      throw new VoiceError(KNOWN.includes(code as VoiceErrorCode) ? (code as VoiceErrorCode) : "failed");
    }
    if (process.env.NODE_ENV === "development") {
      const res = await fetch("/api/voice", {
        method: "POST",
        ...(body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const code = data.error as VoiceErrorCode;
        throw new VoiceError(KNOWN.includes(code) ? code : "failed");
      }
      return data;
    }
    throw new VoiceError("not_configured");
  } catch (err) {
    if (err instanceof VoiceError) throw err;
    throw new VoiceError("network");
  }
}

let statusPromise: Promise<boolean> | null = null;
let statusCheckedAt = 0;

/**
 * Whether natural voice + AI answers are available. A "yes" is remembered for the visit; a "no"
 * is re-checked after a few seconds, so a key added (or a server restarted) is picked up without
 * reloading the page.
 */
export function naturalVoiceAvailable(): Promise<boolean> {
  const stale = statusPromise !== null && Date.now() - statusCheckedAt > 5000;
  if (statusPromise === null || stale) {
    const previous = statusPromise;
    const check = post({ type: "status" })
      .then((d) => d.enabled === true)
      .catch(() => false);
    statusCheckedAt = Date.now();
    statusPromise = previous ? Promise.all([previous, check]).then(([was, now]) => was || now) : check;
    void statusPromise.then((ok) => {
      if (!ok) statusCheckedAt = Date.now(); // keep re-checking "no"
      else statusCheckedAt = Number.POSITIVE_INFINITY; // "yes" never goes stale
    });
  }
  return statusPromise;
}

export async function transcribeSpeech(audio: Blob, language: VoiceLanguage): Promise<string> {
  const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("file", audio, `speech.${ext}`);
  form.append("language", language);
  const d = await post(form);
  return typeof d.transcript === "string" ? d.transcript : "";
}

export interface AssistantReply {
  reply: string;
  audios: string[];
  /** Set when the text answer worked but the natural voice did not. */
  audioError?: string;
}

export async function askAssistant(language: VoiceLanguage, turns: ChatTurn[], facts: AssistantFacts): Promise<AssistantReply> {
  const d = await post({ type: "reply", language, turns, facts });
  if (typeof d.reply !== "string" || !d.reply) throw new VoiceError("failed");
  const audios = Array.isArray(d.audios) ? d.audios.filter((a): a is string => typeof a === "string" && a.length > 0) : [];
  return { reply: d.reply, audios, audioError: typeof d.audioError === "string" ? d.audioError : undefined };
}

/** Text answer only (about a second) — the voice is produced sentence by sentence afterwards. */
export async function getAnswer(language: VoiceLanguage, turns: ChatTurn[], facts: AssistantFacts): Promise<string> {
  const d = await post({ type: "answer", language, turns, facts });
  if (typeof d.reply !== "string" || !d.reply) throw new VoiceError("failed");
  return d.reply;
}

/** Quantity and places the farmer said in one sentence (any language, words or digits). Empty on any failure. */
export async function understand(text: string): Promise<Understood> {
  try {
    const d = await post({ type: "understand", text: text.slice(0, 800) });
    return parseUnderstood(JSON.stringify(d.understood ?? null));
  } catch {
    return { quantity: null, home: null, asked: null }; // never block the answer on this
  }
}

async function speakSentence(language: VoiceLanguage, text: string): Promise<string[]> {
  const d = await post({ type: "speak", language, text });
  const audios = Array.isArray(d.audios) ? d.audios.filter((a): a is string => typeof a === "string" && a.length > 0) : [];
  if (!audios.length) throw new VoiceError("failed");
  return audios;
}

/**
 * Speak an answer in the natural voice with minimal delay: every sentence is voiced in parallel,
 * and playback starts as soon as the first sentence is ready.
 * - onEnd: all sentences played.
 * - onFail(rest): the natural voice failed; `rest` is the text not yet spoken (read it another way).
 * Returns stop(); after stop neither callback fires.
 */
export function speakNaturally(
  text: string,
  language: VoiceLanguage,
  onEnd: () => void,
  onFail: (rest: string, error: VoiceError) => void
): () => void {
  const sentences = sentencesForSpeech(text);
  const jobs = sentences.map((s) => speakSentence(language, s));
  jobs.forEach((j) => j.catch(() => {})); // handled in order below; avoid unhandled-rejection noise
  let stopped = false;
  let stopClip: (() => void) | null = null;
  void (async () => {
    for (let i = 0; i < jobs.length; i++) {
      let clips: string[];
      try {
        clips = await jobs[i];
      } catch (err) {
        if (!stopped) onFail(sentences.slice(i).join(" "), err instanceof VoiceError ? err : new VoiceError("failed"));
        return;
      }
      if (stopped) return;
      await new Promise<void>((resolve) => {
        stopClip = playClips(clips, resolve);
      });
      if (stopped) return;
    }
    if (!stopped) onEnd();
  })();
  return () => {
    stopped = true;
    stopClip?.();
  };
}

// ---------------------------------------------------------------------------
// Playback
// ---------------------------------------------------------------------------

function base64ToBlob(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  // Detect the real format from its header rather than trusting labels.
  const isWav = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46; // "RIFF"
  return new Blob([bytes], { type: isWav ? "audio/wav" : "audio/mpeg" });
}

/** Play base64 clips in order. Returns a stop() function. onEnd fires once, when done or stopped. */
export function playClips(clips: string[], onEnd: () => void): () => void {
  let stopped = false;
  let current: HTMLAudioElement | null = null;
  let url: string | null = null;
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    if (url) URL.revokeObjectURL(url);
    onEnd();
  };
  const playAt = (i: number) => {
    if (stopped || i >= clips.length) return finish();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(base64ToBlob(clips[i]));
    current = new Audio(url);
    current.onended = () => playAt(i + 1);
    current.onerror = () => playAt(i + 1);
    current.play().catch(() => finish()); // e.g. autoplay blocked
  };
  playAt(0);
  return () => {
    stopped = true;
    current?.pause();
    finish();
  };
}

// ---------------------------------------------------------------------------
// Recording with automatic end-of-speech detection
// ---------------------------------------------------------------------------

export function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

function pickMime(): string | undefined {
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return undefined;
}

export interface Recording {
  /** Resolves with the audio, or null if nothing was said. */
  result: Promise<Blob | null>;
  /** Stop now and send what was recorded. */
  stop: () => void;
  /** Stop and throw away the recording. */
  cancel: () => void;
}

/**
 * Record until the speaker goes quiet (after having spoken), or maxMs.
 * Throws VoiceError("unauthorized") if microphone access is refused.
 */
export async function startRecording({ silenceMs = 1300, maxMs = 25000, noSpeechMs = 7000 } = {}): Promise<Recording> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    throw new VoiceError("unauthorized");
  }
  const mime = pickMime();
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: BlobPart[] = [];
  let heardSpeech = false;
  let discard = false;

  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const ctx = AudioCtx ? new AudioCtx() : null;
  const analyser = ctx?.createAnalyser();
  if (ctx && analyser) {
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
  }

  const result = new Promise<Blob | null>((resolve) => {
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      if (discard || !heardSpeech || chunks.length === 0) return resolve(null);
      resolve(new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" }));
    };
  });

  recorder.start(250);
  const startedAt = performance.now();
  let lastLoud = startedAt;
  const samples = analyser ? new Uint8Array(analyser.fftSize) : null;

  const tick = () => {
    if (recorder.state !== "recording") return;
    const now = performance.now();
    if (analyser && samples) {
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / samples.length);
      if (rms > 0.035) {
        heardSpeech = true;
        lastLoud = now;
      }
    } else {
      heardSpeech = true; // no analyser available: rely on the time limit / manual stop
    }
    const quietTooLong = heardSpeech && now - lastLoud > silenceMs;
    const nothingSaid = !heardSpeech && now - startedAt > noSpeechMs;
    if (quietTooLong || nothingSaid || now - startedAt > maxMs) {
      recorder.stop();
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return {
    result,
    stop: () => {
      heardSpeech = true; // the farmer chose to send it — don't second-guess a quiet voice
      if (recorder.state === "recording") recorder.stop();
    },
    cancel: () => {
      discard = true;
      if (recorder.state === "recording") recorder.stop();
    },
  };
}
