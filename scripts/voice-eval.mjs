/**
 * Live check of the voice assistant with your own keys: a scripted phone call in Hindi (15 questions)
 * and in English (10 questions), run through the same server code the app uses.
 *
 *   npm run voice:eval          # both calls
 *   npm run voice:eval -- hi    # Hindi only
 *
 * Needs SARVAM_API_KEY in .env.local. With DATA_GOV_IN_API_KEY it uses today's real AGMARKNET prices;
 * without it, the labelled demo prices. For every answer it prints the timings and any figure that
 * is not in the app's facts, and saves the spoken answer as an MP3 so you can hear the voice.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fetchAgmarknet, indiaToday, normalizeRecords, summarize } from "../supabase/functions/_shared/agmarknet.ts";
import { sentencesForSpeech, ungroundedNumbers } from "../supabase/functions/_shared/sarvam.ts";
import { handleVoiceRequest } from "../supabase/functions/_shared/voiceHandler.ts";
import { demoAgmarknetRecords } from "../src/lib/agmarknetDemo.ts";
import { factsFrom, samePlace } from "../src/lib/assistantFactsCore.ts";
import { effectiveState } from "../src/lib/placeStore.ts";

const CALLS = {
  hi: {
    crop: "wheat",
    cropName: "Wheat",
    opener: "नमस्ते जी! मैं फसलनीति हूँ। बताइए, कौन सी फसल बेचनी है और लगभग कितने क्विंटल है?",
    lines: [
      "नमस्ते जी, मुझे अपना गेहूं बेचना है।",
      "मेरे पास लगभग पच्चीस क्विंटल गेहूं है।",
      "मैं मध्य प्रदेश में उज्जैन ज़िले से हूँ।",
      "आज उज्जैन मंडी में गेहूं का क्या भाव चल रहा है?",
      "मेरे आसपास कौन सी मंडी सबसे अच्छा भाव दे रही है?",
      "पिछली बार से भाव बढ़ा है या घटा है?",
      "मेरे पच्चीस क्विंटल के कुल कितने पैसे बनेंगे?",
      "अभी बेच दूं या एक दो महीने रुक जाऊं?",
      "राजस्थान में गेहूं का क्या भाव है?",
      "पूरे देश में सबसे ज़्यादा भाव कहाँ मिल रहा है?",
      "गेहूं में कितनी नमी चल जाती है?",
      "इस साल गेहूं का सरकारी समर्थन मूल्य कितना है?",
      "अगले हफ्ते बारिश का क्या अनुमान है?",
      "सबसे ज़्यादा पैसा किस खरीदार से मिलेगा?",
      "ठीक है जी, बहुत धन्यवाद।",
    ],
  },
  en: {
    crop: "cotton",
    cropName: "Cotton",
    opener: "Namaste! I'm FasalNiti. Which crop do you want to sell, and about how many quintals?",
    lines: [
      "Hello, I want to sell my cotton.",
      "I have around forty quintals.",
      "My farm is in Hisar district, Haryana.",
      "What's the cotton rate at Barwala mandi today?",
      "Which mandi in Haryana is paying the best?",
      "Which state has the highest cotton price right now?",
      "How much will my forty quintals fetch?",
      "Is the price going up or down?",
      "What moisture should cotton have to avoid weight cuts?",
      "Okay, thank you, that's all.",
    ],
  },
};

try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: the key check below explains what to do
}
const SARVAM = process.env.SARVAM_API_KEY?.trim();
const DATA_GOV = process.env.DATA_GOV_IN_API_KEY?.trim();
if (!SARVAM) {
  console.error("Put your Sarvam key in .env.local as SARVAM_API_KEY=… (dashboard.sarvam.ai → API keys), then run this again.");
  process.exit(1);
}

const send = async (body) => {
  const req = new Request("http://local/voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const res = await handleVoiceRequest(req, SARVAM);
  if (res.status !== 200) throw new Error(`${body.type}: HTTP ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
};

console.log(DATA_GOV ? "Fetching today's AGMARKNET prices from data.gov.in…" : "No DATA_GOV_IN_API_KEY: using the DEMO prices (not real).");
const { records } = DATA_GOV ? await fetchAgmarknet({ apiKey: DATA_GOV }) : { records: demoAgmarknetRecords(indiaToday()) };
const { quotes } = normalizeRecords(records);
console.log(`${records.length} reports, ${quotes.length} usable.\n`);

const out = join(tmpdir(), "fasalniti-voice-eval");
mkdirSync(out, { recursive: true });
const only = process.argv[2];
const results = [];

for (const [lang, call] of Object.entries(CALLS)) {
  if (only && only !== lang) continue;
  const mine = quotes.filter((q) => q.key === call.crop);
  const india = mine.length ? summarize(mine, { commodity: call.crop }) : null;
  const farmer = { quantity: 0, state: "", district: "" };
  const turns = [];
  console.log(`=== ${lang.toUpperCase()} · ${call.cropName} · ${mine.length} reports today ===`);

  for (const [i, line] of call.lines.entries()) {
    const n = String(i + 1).padStart(2, "0");
    const t0 = Date.now();
    const { understood: heard } = await send({ type: "understand", text: line });
    const tUnderstand = Date.now() - t0;
    if (heard.quantity) farmer.quantity = heard.quantity;
    if (heard.home && india) {
      // Spell the farmer's place the way AGMARKNET does, as the app does.
      farmer.state = india.options.states.find((s) => samePlace(s, heard.home.state)) ?? heard.home.state;
      const districts = summarize(mine, { commodity: call.crop, state: farmer.state }).options.districts;
      farmer.district = (heard.home.district && districts.find((d) => samePlace(d, heard.home.district))) || "";
    }
    const state = india ? effectiveState(farmer.state, india.options.states, india.rows) : "";
    const chosen = state !== "" && state === farmer.state;
    const facts = factsFrom({
      cropKey: call.crop,
      cropName: call.cropName,
      quantity: farmer.quantity,
      today: indiaToday(),
      india,
      area: state ? { state, district: chosen && farmer.district ? farmer.district : null, chosenByFarmer: chosen, summary: summarize(mine, { commodity: call.crop, state }) } : null,
      asked: heard.asked,
      ranked: [],
    });

    turns.push({ role: "user", content: line });
    const conversation = [{ role: "assistant", content: call.opener }, ...turns.slice(-30)];
    const warned = [];
    const warn = console.warn;
    console.warn = (...a) => warned.push(a.join(" "));
    const t1 = Date.now();
    let reply;
    try {
      ({ reply } = await send({ type: "answer", language: lang, turns: conversation, facts }));
    } finally {
      console.warn = warn;
    }
    const tAnswer = Date.now() - t1;
    turns.push({ role: "assistant", content: reply });

    // Voice it the way the app does: every sentence in parallel, playback from the first.
    const t2 = Date.now();
    const clips = await Promise.all(sentencesForSpeech(reply).map((s) => send({ type: "speak", language: lang, text: s }).then((r) => ({ ...r, at: Date.now() }))));
    const tFirstAudio = clips[0].at - t2;
    writeFileSync(join(out, `${lang}-${n}.mp3`), Buffer.concat(clips.flatMap((c) => c.audios).map((a) => Buffer.from(a, "base64"))));

    const invented = ungroundedNumbers(reply, facts, conversation);
    results.push({ lang, n, tUnderstand, tAnswer, tFirstAudio, guarded: warned.length > 0, invented });
    console.log(`[${lang} ${n}] Farmer: ${line}`);
    console.log(`       understood: ${JSON.stringify(heard)} → area ${state || "—"}${facts.mandi?.asked ? `, asked ${facts.mandi.asked.place}` : ""}`);
    console.log(`       FasalNiti: ${reply}`);
    console.log(
      `       understand ${tUnderstand} ms · answer ${tAnswer} ms · first audio ${tFirstAudio} ms · voice ${clips[0].voice}` +
        (warned.length ? ` · GUARD: ${warned.join(" | ")}` : "") +
        (invented.length ? ` · INVENTED ${invented.join(", ")}` : "")
    );
  }
  console.log();
}

if (!results.length) {
  console.error(`Unknown call "${only}": use hi or en.`);
  process.exit(1);
}
const avg = (k) => Math.round(results.reduce((a, r) => a + r[k], 0) / results.length);
console.log(`${results.length} answers. Average: understand ${avg("tUnderstand")} ms, answer ${avg("tAnswer")} ms, first audio ${avg("tFirstAudio")} ms.`);
console.log(`Answers the guard had to correct: ${results.filter((r) => r.guarded).length}. Answers with a figure not in the facts: ${results.filter((r) => r.invented.length).length}.`);
console.log(`Spoken answers (MP3): ${out}`);
