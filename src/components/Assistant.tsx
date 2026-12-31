"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Mic, Sparkles, Sprout, Square, Volume2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { buildAssistantFacts, placeFromVoice } from "@/lib/assistantFacts";
import { detectCommodity, useCommodityLabel, type CommodityKey } from "@/lib/commodity";
import { LANGUAGES, formatRupees, isLanguage, type TranslationKey } from "@/lib/i18n";
import { loadMandiPrices, useMandiCatalog } from "@/lib/mandiApi";
import { placeStore, usePlace } from "@/lib/placeStore";
import { comparisonBuyers, parseSaleRequest, rankForSale } from "@/lib/sale";
import { saleStore, toNumber, useSale } from "@/lib/saleStore";
import { useCustomBuyers } from "@/lib/storage";
import {
  VoiceError,
  canRecord,
  getAnswer,
  naturalVoiceAvailable,
  speakNaturally,
  startRecording,
  transcribeSpeech,
  understand,
  type ChatTurn,
  type Recording,
  type Understood,
  type VoiceLanguage,
} from "@/lib/voice";

// Minimal typing for the browser speech-recognition fallback (not in TypeScript's DOM lib).
interface BrowserRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type RecognitionCtor = new () => BrowserRecognition;
function browserRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const FAQ: { q: TranslationKey; a: TranslationKey }[] = [
  { q: "voice.q2", a: "voice.a2" },
  { q: "voice.q3", a: "voice.a3" },
  { q: "voice.q4", a: "voice.a4" },
];

/** Voice-only languages: the screens stay in the app language, the conversation happens in these. */
const EXTRA_VOICE = [
  { code: "gu", native: "ગુજરાતી", speech: "gu-IN" },
  { code: "ml", native: "മലയാളം", speech: "ml-IN" },
  { code: "or", native: "ଓଡ଼ିଆ", speech: "or-IN" },
] as const;
type ExtraVoice = (typeof EXTRA_VOICE)[number]["code"];

/** FasalNiti speaks first and asks, so the farmer knows it is a conversation, not a search box. */
const OPENER: Record<VoiceLanguage, string> = {
  en: "Namaste! I'm FasalNiti. Which crop do you want to sell, and about how many quintals?",
  hi: "नमस्ते जी! मैं फसलनीति हूँ। बताइए, कौन सी फसल बेचनी है और लगभग कितने क्विंटल है?",
  pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਜੀ! ਮੈਂ ਫ਼ਸਲਨੀਤੀ ਹਾਂ। ਦੱਸੋ, ਕਿਹੜੀ ਫ਼ਸਲ ਵੇਚਣੀ ਹੈ ਤੇ ਲਗਭਗ ਕਿੰਨੇ ਕੁਇੰਟਲ ਹੈ?",
  bn: "নমস্কার! আমি ফসলনীতি। বলুন, কোন ফসল বিক্রি করতে চান আর মোটামুটি কত কুইন্টাল?",
  mr: "नमस्कार! मी फसलनीती. सांगा, कोणतं पीक विकायचं आहे आणि साधारण किती क्विंटल आहे?",
  ta: "வணக்கம்! நான் ஃபசல்நீதி. எந்தப் பயிரை விற்க வேண்டும், சுமார் எத்தனை குவிண்டால் இருக்கிறது?",
  te: "నమస్కారం! నేను ఫసల్‌నీతి. ఏ పంట అమ్మాలి, సుమారు ఎన్ని క్వింటాళ్లు ఉన్నాయి?",
  kn: "ನಮಸ್ಕಾರ! ನಾನು ಫಸಲ್‌ನೀತಿ. ಯಾವ ಬೆಳೆ ಮಾರಬೇಕು, ಸುಮಾರು ಎಷ್ಟು ಕ್ವಿಂಟಾಲ್ ಇದೆ ಹೇಳಿ?",
  gu: "નમસ્તે! હું ફસલનીતિ છું. કહો, કયો પાક વેચવો છે અને આશરે કેટલા ક્વિન્ટલ છે?",
  ml: "നമസ്കാരം! ഞാൻ ഫസൽനീതി. ഏത് വിളയാണ് വിൽക്കേണ്ടത്, ഏകദേശം എത്ര ക്വിന്റൽ ഉണ്ട്?",
  or: "ନମସ୍କାର! ମୁଁ ଫସଲନୀତି। କହନ୍ତୁ, କେଉଁ ଫସଲ ବିକିବାକୁ ଅଛି ଆଉ ପାଖାପାଖି କେତେ କ୍ୱିଣ୍ଟାଲ?",
};

/** Longest an answer waits for the AI to read quantities in words and places, before going ahead without them. */
const UNDERSTAND_BUDGET_MS = 3000;
const HEARD_NOTHING: Understood = { quantity: null, home: null, asked: null };

/** Best installed voice for the phone's own speech: an Indian one for the language, Indian English for English. */
function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const norm = (l: string) => l.replace("_", "-").toLowerCase();
  const base = norm(lang).split("-")[0];
  const good = /natural|online|neural|premium|enhanced|google|lekha|rishi|veena|neerja|swara|madhur|prabhat|kiyara|aditi|raveena/i;
  for (const tier of base === "en" ? ["en-in", "en-gb", "en"] : [norm(lang), base]) {
    const match = voices.filter((v) => norm(v.lang).startsWith(tier));
    if (match.length) return match.find((v) => good.test(v.name)) ?? match[0];
  }
  return undefined;
}

type Phase = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
  lang: VoiceLanguage;
}

/**
 * FasalNiti's voice assistant. Speak or type; it answers out loud.
 * - With the voice backend (Sarvam): natural Indian voices, speech recognition that works in every
 *   browser, and AI answers grounded in the farmer's comparison and official mandi prices.
 * - Without it: the browser's own speech features and ready-made answers.
 */
export default function Assistant({ autoListen = false, startHandsFree = true }: { autoListen?: boolean; startHandsFree?: boolean }) {
  const { t, language, setLanguage, speechLang } = useLanguage();
  const sale = useSale();
  const customBuyers = useCustomBuyers();
  const catalog = useMandiCatalog();
  const labelOf = useCommodityLabel();
  const place = usePlace();

  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [natural, setNatural] = useState<boolean | null>(null);
  const [handsFree, setHandsFree] = useState(startHandsFree);
  const [extraLang, setExtraLang] = useState<ExtraVoice | null>(null);
  const voiceLang: VoiceLanguage = extraLang ?? language;
  const voiceSpeech = extraLang ? EXTRA_VOICE.find((l) => l.code === extraLang)!.speech : speechLang;

  // Refs so async callbacks always see the latest values.
  const messagesRef = useRef<Message[]>([]);
  const handsFreeRef = useRef(startHandsFree);
  const recordingRef = useRef<Recording | null>(null);
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);
  // Each spoken answer gets a token; stopping bumps it so a stopped answer never triggers "listen again".
  const speechTokenRef = useRef(0);
  const idRef = useRef(0);
  const quietRef = useRef(0); // consecutive "heard nothing" in hands-free mode
  const listenRef = useRef<() => void>(() => {});
  const beginRef = useRef<() => void>(() => {});
  const greetedRef = useRef(new Set<VoiceLanguage>());
  // `language` here is the conversation's language (may be a voice-only one); `t` stays the app's.
  const liveRef = useRef({ sale, customBuyers, catalog, place, language: voiceLang, speechLang: voiceSpeech, natural, t, labelOf });
  // Keep the latest values available to async callbacks (updated after every render).
  useLayoutEffect(() => {
    liveRef.current = { sale, customBuyers, catalog, place, language: voiceLang, speechLang: voiceSpeech, natural, t, labelOf };
  });

  // Load the government crop list early so any crop the farmer names is recognised,
  // and the phone's voices (some browsers list them only after a first request).
  useEffect(() => {
    void loadMandiPrices({ commodity: liveRef.current.sale.crop });
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
  }, []);

  useEffect(() => {
    let alive = true;
    void naturalVoiceAvailable().then((ok) => alive && setNatural(ok));
    return () => {
      alive = false;
    };
  }, []);

  const setHands = (on: boolean) => {
    handsFreeRef.current = on;
    setHandsFree(on);
  };

  const stopEverything = useCallback(() => {
    speechTokenRef.current++;
    recordingRef.current?.cancel();
    recordingRef.current = null;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    stopAudioRef.current?.();
    stopAudioRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // Stop the mic and audio when the page is hidden by navigation (Next.js keeps it mounted) or unmounted,
  // and make sure an answer that arrives afterwards is not spoken.
  const visibleRef = useRef(true);
  useLayoutEffect(() => {
    visibleRef.current = true;
    return () => {
      visibleRef.current = false;
      stopEverything();
    };
  }, [stopEverything]);

  // Language changed: the old-language audio/recording no longer fits.
  useEffect(() => {
    stopEverything();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the button after stopping external audio/mic
    setPhase("idle");
  }, [voiceLang, stopEverything]);

  /** Up-to-date "is the natural voice connected?" (re-checks if it was not, e.g. key just added). */
  const ensureNatural = async (): Promise<boolean> => {
    if (liveRef.current.natural) return true;
    const ok = await naturalVoiceAvailable();
    liveRef.current = { ...liveRef.current, natural: ok };
    setNatural(ok);
    return ok;
  };

  const push = (role: Message["role"], text: string) => {
    const msg = { id: ++idRef.current, role, text, lang: liveRef.current.language };
    messagesRef.current = [...messagesRef.current, msg];
    setMessages(messagesRef.current);
  };

  /** Speak with the phone's own voice (fallback). */
  const speakWithBrowser = (text: string, done: () => void) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = liveRef.current.speechLang;
      const voice = pickVoice(liveRef.current.speechLang);
      if (voice) u.voice = voice;
      u.rate = 0.95;
      u.onend = done;
      u.onerror = done;
      stopAudioRef.current = () => window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      return;
    }
    done();
  };

  /** Speak an answer: the natural voice when connected (sentence by sentence), else the phone's voice. */
  const speakOut = (text: string, natural: boolean) => {
    if (!visibleRef.current) return; // closed while we were thinking
    const token = ++speechTokenRef.current;
    const done = () => {
      if (token !== speechTokenRef.current) return; // stopped or replaced meanwhile
      stopAudioRef.current = null;
      setPhase("idle");
      // A short pause before the mic opens, so it doesn't catch the end of our own voice.
      if (handsFreeRef.current)
        setTimeout(() => {
          if (token === speechTokenRef.current && handsFreeRef.current) listenRef.current();
        }, 250);
    };
    setPhase("speaking");
    if (natural) {
      stopAudioRef.current = speakNaturally(text, liveRef.current.language, done, (rest, error) => {
        if (token !== speechTokenRef.current) return;
        if (error.code === "no_credits") setNotice(liveRef.current.t("talk.noCredits"));
        speakWithBrowser(rest, done); // never go silent mid-answer
      });
      return;
    }
    speakWithBrowser(text, done);
  };

  /** Ready-made answer when the AI isn't connected: best buyer for the crop/quantity, or help text. */
  const fallbackAnswer = async (commodity: CommodityKey, quantity: number, understood: boolean) => {
    const { t: tr, sale: s, customBuyers: custom, labelOf: label } = liveRef.current;
    if (!understood) return tr("assist.fallback");
    if (quantity <= 0) return tr("summary.empty");
    const buyers = await comparisonBuyers(commodity, custom);
    const best = rankForSale(buyers, quantity, toNumber(s.costInput), s.transportPct)[0];
    if (!best) return tr("offers.noneForCrop");
    return tr("assist.result", {
      qty: quantity,
      crop: label(commodity),
      buyer: best.buyerName,
      amount: formatRupees(best.netSaleRealisation),
    });
  };

  /** Handle one question from the farmer (typed or spoken). */
  const handle = async (question: string) => {
    const text = question.trim();
    if (!text) return;
    setNotice(null);
    push("user", text);
    setPhase("thinking");

    const useAi = await ensureNatural();
    const { sale: s, catalog: cat, language: lang, customBuyers: custom, t: tr, place: home } = liveRef.current;

    // Understand crop and quantity (any crop in the government data, any of the 8 languages)
    // and update the calculator so the screen matches the answer.
    const parsed = parseSaleRequest(text);
    // Quantity in words ("ਵੀਹ ਕੁਇੰਟਲ") and places ("मैं करनाल से हूँ", "पंजाब में क्या भाव है?"): the AI reads
    // them, but the answer never waits long for it.
    const heard = useAi
      ? await Promise.race([understand(text), new Promise<Understood>((r) => setTimeout(() => r(HEARD_NOTHING), UNDERSTAND_BUDGET_MS))])
      : HEARD_NOTHING;
    if (parsed.quantity === undefined && heard.quantity !== null) parsed.quantity = heard.quantity;
    const mentioned = detectCommodity(text, cat.length ? cat.map((c) => c.key) : []) ?? parsed.crop ?? null;
    const commodity = mentioned ?? s.crop;
    if (mentioned || parsed.quantity !== undefined) {
      saleStore.set({ crop: commodity, ...(parsed.quantity !== undefined ? { quantityInput: String(parsed.quantity) } : {}) });
    }
    const quantity = parsed.quantity ?? toNumber(s.quantityInput);

    try {
      if (useAi) {
        // "I'm from Karnal": remember it, so the screens and every later answer use their own mandis.
        const said = heard.home ? await placeFromVoice(heard.home, commodity) : null;
        if (said) placeStore.set(said);
        const facts = await buildAssistantFacts({
          commodity,
          quantity,
          cultivationCost: toNumber(s.costInput),
          transportPct: s.transportPct,
          customBuyers: custom,
          place: said ?? home,
          asked: heard.asked,
        });
        // The spoken opener starts every conversation, so the AI knows what it already asked.
        const turns: ChatTurn[] = [
          { role: "assistant", content: OPENER[lang] },
          ...messagesRef.current
            .filter((m) => m.lang === lang)
            .slice(-30)
            .map((m) => ({ role: m.role, content: m.text.slice(0, 800) })),
        ];
        let reply = await getAnswer(lang, turns, facts);
        // Demo data must never sound like a real offer: the app (not the AI) always says so.
        if (facts.buyers?.some((b) => b.kind.startsWith("example"))) reply = `${reply.trim()} ${tr("detail.demoNote")}`;
        push("assistant", reply);
        speakOut(reply, true);
        return;
      }
      const answer = await fallbackAnswer(commodity, quantity, Boolean(mentioned || parsed.quantity !== undefined));
      push("assistant", answer);
      speakOut(answer, false);
    } catch (err) {
      const code = err instanceof VoiceError ? err.code : "failed";
      setPhase("idle");
      setHands(false);
      if (code === "no_credits") setNotice(tr("talk.noCredits"));
      else if (code === "not_configured") {
        setNatural(false);
        const answer = await fallbackAnswer(commodity, quantity, Boolean(mentioned || parsed.quantity !== undefined));
        push("assistant", answer);
        speakOut(answer, false);
      } else setNotice(tr("talk.error"));
    }
  };

  /** Listen once: natural-voice recording if available, else the browser's recogniser. */
  const listen = async () => {
    if (!visibleRef.current) return;
    const useServer = await ensureNatural();
    const { language: lang, speechLang: sl, t: tr } = liveRef.current;
    stopEverything();
    setNotice(null);

    if (useServer && canRecord()) {
      let rec: Recording;
      try {
        rec = await startRecording();
      } catch {
        setPhase("idle");
        setHands(false);
        setNotice(tr("talk.micBlocked"));
        return;
      }
      recordingRef.current = rec;
      setPhase("listening");
      const audio = await rec.result;
      if (recordingRef.current !== rec || !visibleRef.current) return; // cancelled or closed meanwhile
      recordingRef.current = null;
      if (!audio) {
        setPhase("idle");
        if (++quietRef.current >= 2) setHands(false); // don't loop forever in a quiet room
        setNotice(tr("talk.didntHear"));
        return;
      }
      quietRef.current = 0;
      setPhase("transcribing");
      try {
        const transcript = await transcribeSpeech(audio, lang);
        if (!visibleRef.current) return;
        if (!transcript) {
          setPhase("idle");
          setNotice(tr("talk.didntHear"));
          return;
        }
        await handle(transcript);
      } catch (err) {
        setPhase("idle");
        setHands(false);
        setNotice(err instanceof VoiceError && err.code === "no_credits" ? tr("talk.noCredits") : tr("talk.error"));
      }
      return;
    }

    const Ctor = browserRecognition();
    if (!Ctor) {
      setNotice(tr("talk.micBlocked"));
      return;
    }
    const rec = new Ctor();
    rec.lang = sl;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let got = false;
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        got = true;
        void handle(transcript);
      }
    };
    rec.onerror = () => setNotice(tr("talk.didntHear"));
    rec.onend = () => {
      recognitionRef.current = null;
      if (!got) setPhase("idle");
    };
    recognitionRef.current = rec;
    setPhase("listening");
    rec.start();
  };
  /** Start of a hands-free conversation: FasalNiti greets out loud and asks, then listens. */
  const begin = async () => {
    const lang = liveRef.current.language;
    const fresh = !greetedRef.current.has(lang) && !messagesRef.current.some((m) => m.lang === lang);
    if (!fresh || !handsFreeRef.current) return listen();
    greetedRef.current.add(lang);
    const useAi = await ensureNatural();
    stopEverything();
    setNotice(null);
    speakOut(OPENER[lang], useAi); // hands-free: listening starts when the greeting ends
  };
  useLayoutEffect(() => {
    listenRef.current = () => void listen();
    beginRef.current = () => void begin();
  });

  // Opened from "Start talking": begin the conversation right away.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoListen || autoStarted.current || natural === null) return;
    autoStarted.current = true;
    beginRef.current();
  }, [autoListen, natural]);

  const micPressed = () => {
    if (phase === "listening") {
      if (recordingRef.current) recordingRef.current.stop();
      else recognitionRef.current?.abort();
      return;
    }
    if (phase === "speaking") {
      setHands(false);
      stopEverything();
      setPhase("idle");
      return;
    }
    if (phase === "idle") void begin();
  };

  const busy = phase === "thinking" || phase === "transcribing";
  const statusText =
    phase === "listening"
      ? t("assist.listening")
      : busy
        ? t("talk.thinking")
        : phase === "speaking"
          ? t("talk.speaking")
          : t("talk.tap");

  const visible = messages.filter((m) => m.lang === voiceLang);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [visible.length, phase]);

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-labelledby="assistant-title">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
            <Sprout className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 id="assistant-title" className="font-bold text-ink">
              {t("assist.title")}
            </h2>
            <p className="text-sm text-ink-soft">{t("assist.sub")}</p>
          </div>
        </div>
        <select
          value={voiceLang}
          onChange={(e) => {
            const v = e.target.value;
            if (isLanguage(v)) {
              setExtraLang(null);
              setLanguage(v);
            } else setExtraLang(v as ExtraVoice);
          }}
          aria-label={t("talk.voiceLanguage")}
          className="min-h-10 rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink"
        >
          {[...LANGUAGES, ...EXTRA_VOICE].map((l) => (
            <option key={l.code} value={l.code}>
              {l.native}
            </option>
          ))}
        </select>
      </div>

      {natural !== null && (
        <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${natural ? "bg-leaf-soft text-ink" : "bg-surface-alt text-ink-soft"}`}>
          {natural ? <Sparkles className="h-3.5 w-3.5 text-leaf" aria-hidden /> : <Volume2 className="h-3.5 w-3.5" aria-hidden />}
          {natural ? t("talk.naturalOn") : t("talk.naturalOff")}
        </p>
      )}

      {/* Conversation */}
      <div ref={listRef} className="mt-4 max-h-80 space-y-2 overflow-y-auto" aria-live="polite">
        <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-sm bg-surface-alt px-4 py-3 text-ink">{OPENER[voiceLang]}</p>
        {visible.map((m) =>
          m.role === "user" ? (
            <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-leaf-soft px-4 py-2 text-ink">
              {m.text}
            </p>
          ) : (
            <p key={m.id} className="w-fit max-w-[92%] whitespace-pre-line rounded-2xl rounded-bl-sm bg-surface-alt px-4 py-3 text-lg text-ink">
              {m.text}
            </p>
          )
        )}
        {busy && (
          <p className="inline-flex items-center gap-2 rounded-2xl bg-surface-alt px-4 py-3 text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {t("talk.thinking")}
          </p>
        )}
      </div>

      {notice && (
        <p role="status" className="mt-3 rounded-xl bg-gold-soft p-3 text-sm font-semibold text-ink ring-1 ring-line">
          {notice}
        </p>
      )}

      {/* Big talk button */}
      <div className="mt-5 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={micPressed}
          disabled={busy || natural === null}
          aria-label={statusText}
          className={`relative flex h-20 w-20 items-center justify-center rounded-full text-on-brand shadow-lg transition-transform active:scale-95 disabled:opacity-60 ${
            phase === "listening" ? "bg-loss" : phase === "speaking" ? "bg-leaf" : "bg-brand hover:bg-brand-hover"
          }`}
        >
          {phase === "listening" && <span className="absolute inset-0 animate-ping rounded-full bg-loss/40" aria-hidden />}
          {busy ? (
            <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
          ) : phase === "speaking" ? (
            <Square className="h-7 w-7" aria-hidden />
          ) : (
            <Mic className="h-8 w-8" aria-hidden />
          )}
        </button>
        <p className="font-semibold text-ink">{statusText}</p>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-soft">
          <input type="checkbox" checked={handsFree} onChange={(e) => setHands(e.target.checked)} className="h-5 w-5 accent-[var(--leaf)]" />
          {t("talk.handsFree")}
        </label>
      </div>

      {/* Quick questions */}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handle(`${t("assist.bestNow")} (${labelOf(sale.crop)}, ${toNumber(sale.quantityInput)} ${t("common.qtl")})`)}
          className="min-h-10 rounded-full border border-leaf bg-leaf-soft px-3 text-left text-sm font-semibold text-ink"
        >
          {t("assist.bestNow")}
        </button>
        {FAQ.map((f) => (
          <button
            key={f.q}
            type="button"
            disabled={busy}
            onClick={() => {
              if (natural) {
                void handle(t(f.q));
              } else {
                push("user", t(f.q));
                push("assistant", t(f.a));
                speakOut(t(f.a), false);
              }
            }}
            className="min-h-10 rounded-full border border-line bg-surface px-3 text-left text-sm font-semibold text-ink hover:border-leaf"
          >
            {t(f.q)}
          </button>
        ))}
      </div>

      {/* Type instead of speaking */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = input.trim();
          if (!q || busy) return;
          setInput("");
          stopEverything();
          void handle(q);
        }}
        className="mt-4 flex items-center gap-2"
      >
        <div className="flex min-h-12 flex-1 items-center rounded-xl border-2 border-line bg-surface-alt pl-3 focus-within:border-leaf">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("assist.placeholder")}
            aria-label={t("assist.placeholder")}
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-ink outline-none placeholder:text-ink-soft"
          />
          <button type="submit" disabled={busy} aria-label={t("assist.send")} className="flex h-11 w-11 items-center justify-center text-ink-soft hover:text-leaf">
            <ArrowRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </form>
    </section>
  );
}
