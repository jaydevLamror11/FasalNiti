import assert from "node:assert/strict";
import test from "node:test";

import {
  SarvamError,
  VOICE_FOR_LANGUAGE,
  chat,
  cleanForSpeech,
  speak,
  splitForSpeech,
  systemPrompt,
  transcribe,
} from "../supabase/functions/_shared/sarvam.ts";
import { handleVoiceRequest } from "../supabase/functions/_shared/voiceHandler.ts";

/** A fake Sarvam API that records requests and replies per path. */
function fakeSarvam(handlers) {
  const calls = [];
  const impl = async (url, init) => {
    const path = new URL(url).pathname;
    calls.push({ path, init });
    const h = handlers[path];
    if (!h) return new Response(JSON.stringify({ error: { code: "not_found_error" } }), { status: 404 });
    const [status, body] = await h(init, calls.filter((c) => c.path === path).length);
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  return { impl, calls };
}

test("a natural voice is chosen for every language, from the documented catalog", () => {
  assert.deepEqual(Object.keys(VOICE_FOR_LANGUAGE).sort(), ["bn", "en", "gu", "hi", "kn", "ml", "mr", "or", "pa", "ta", "te"]);
  assert.equal(VOICE_FOR_LANGUAGE.gu, "bhavik_gu_conversation");
  assert.equal(VOICE_FOR_LANGUAGE.hi, "simran_hi_conversation");
  assert.equal(VOICE_FOR_LANGUAGE.pa, "anand_pa_conversation");
});

test("speech-to-text: documented endpoint, auth header and form fields", async () => {
  const { impl, calls } = fakeSarvam({ "/speech-to-text": async () => [200, { request_id: "r", transcript: " गेहूं का भाव ", language_code: "hi-IN" }] });
  const text = await transcribe(new Blob(["x"], { type: "audio/webm" }), "speech.webm", "hi", { apiKey: "k", fetchImpl: impl });
  assert.equal(text, "गेहूं का भाव");
  const { init } = calls[0];
  assert.equal(init.method, "POST");
  assert.equal(init.headers["api-subscription-key"], "k");
  assert.equal(init.body.get("model"), "saaras:v4");
  assert.equal(init.body.get("language_code"), "hi-IN");
  assert.ok(init.body.get("file") instanceof Blob);
});

test("chat: documented v2 endpoint and model; markdown and reasoning tags are cleaned", async () => {
  const { impl, calls } = fakeSarvam({
    "/v2/chat/completions": async () => [200, { choices: [{ message: { content: "<think>hmm</think>**Sonipat** mandi mein ₹2,450 mil raha hai." } }] }],
  });
  const reply = await chat("system", [{ role: "user", content: "bhav?" }], { apiKey: "k", fetchImpl: impl });
  assert.equal(reply, "Sonipat mandi mein ₹2,450 mil raha hai.");
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.model, "sarvam-105b-conversations");
  assert.equal(sent.messages[0].role, "system");
  assert.equal(sent.messages.at(-1).content, "bhav?");
});

test("text-to-speech: natural voice first, falls back to bulbul:v3 if the voice is rejected", async () => {
  const { impl, calls } = fakeSarvam({
    "/text-to-speech": async (init) => {
      const body = JSON.parse(init.body);
      if (body.model === "bulbul:v4-flash") return [400, { error: { code: "invalid_request_error", message: "unknown speaker" } }];
      return [200, { request_id: "r", audios: ["QUJD"] }];
    },
  });
  const { audios, voice } = await speak("नमस्ते किसान भाई।", "hi", { apiKey: "k", fetchImpl: impl });
  assert.deepEqual(audios, ["QUJD"]);
  assert.equal(voice, "bulbul:v3/default");
  const first = JSON.parse(calls[0].init.body);
  assert.equal(first.model, "bulbul:v4-flash");
  assert.equal(first.speaker, "simran_hi_conversation");
  assert.equal(first.language_code, "hi-IN");
  const second = JSON.parse(calls[1].init.body);
  assert.equal(second.model, "bulbul:v3");
  assert.equal(second.speaker, undefined);
});

test("text-to-speech: auth or credit problems are NOT hidden by the fallback", async () => {
  const { impl } = fakeSarvam({ "/text-to-speech": async () => [403, { error: { code: "invalid_api_key_error" } }] });
  await assert.rejects(speak("hello", "en", { apiKey: "bad", fetchImpl: impl }), (e) => e instanceof SarvamError && e.code === "unauthorized");
  const { impl: broke } = fakeSarvam({ "/text-to-speech": async () => [402, { error: { code: "insufficient_quota_error" } }] });
  await assert.rejects(speak("hello", "en", { apiKey: "k", fetchImpl: broke }), (e) => e.code === "no_credits");
});

test("long answers are split under the TTS limit at sentence ends (incl. Hindi danda)", () => {
  const sentence = "यह एक वाक्य है। ";
  const chunks = splitForSpeech(sentence.repeat(400), 2400);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.length <= 2400 && c.endsWith("।")));
  assert.deepEqual(splitForSpeech("Short answer."), ["Short answer."]);
});

test("cleanForSpeech removes markdown/lists", () => {
  assert.equal(cleanForSpeech("## Title\n- **one**\n- two"), "Title\none\ntwo");
});

test("system prompt: right language, grounded facts, no invented prices, reference ≠ offer", () => {
  const p = systemPrompt("pa", { crop: "Wheat", mandi: { referencePrice: 2538, latestDate: "2026-11-12", top: [] } });
  assert.match(p, /Punjabi \(Gurmukhi script\)/);
  assert.match(p, /Never invent a price/);
  assert.match(p, /not offers from a buyer/);
  assert.match(p, /"referencePrice":2538/);
});

test("missing key: status says disabled, requests say not_configured (app falls back)", async () => {
  const status = await handleVoiceRequest(new Request("http://x", { method: "POST", body: JSON.stringify({ type: "status" }), headers: { "content-type": "application/json" } }), undefined);
  assert.deepEqual(status, { status: 200, body: { enabled: false } });
  const reply = await handleVoiceRequest(
    new Request("http://x", {
      method: "POST",
      body: JSON.stringify({ type: "reply", language: "hi", turns: [{ role: "user", content: "भाव?" }], facts: {} }),
      headers: { "content-type": "application/json" },
    }),
    undefined
  );
  assert.equal(reply.status, 503);
  assert.equal(reply.body.error, "not_configured");
});

test("handler validates input strictly", async () => {
  const send = (body) =>
    handleVoiceRequest(new Request("http://x", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }), "k");
  assert.equal((await send({ type: "reply", language: "xx", turns: [{ role: "user", content: "a" }] })).status, 400); // bad language
  assert.equal((await send({ type: "reply", language: "hi", turns: [] })).status, 400); // no question
  assert.equal((await send({ type: "reply", language: "hi", turns: [{ role: "assistant", content: "a" }] })).status, 400); // must end with user
  assert.equal((await send({ type: "reply", language: "hi", turns: [{ role: "user", content: "a".repeat(801) }] })).status, 400); // too long
  assert.equal((await send({ type: "reply", language: "hi", turns: Array(41).fill({ role: "user", content: "a" }) })).status, 400); // too many
  assert.equal((await send({ type: "reply", language: "hi", turns: [{ role: "user", content: "a" }], facts: { x: "y".repeat(17000) } })).status, 413);
  assert.equal((await send({ type: "understand", text: " " })).status, 400);
  assert.equal((await send({ type: "understand", text: "a".repeat(801) })).status, 400);
  assert.equal((await send({ type: "nope" })).status, 400);

  const form = new FormData();
  form.append("language", "hi");
  form.append("file", new Blob([]), "empty.webm");
  assert.equal((await handleVoiceRequest(new Request("http://x", { method: "POST", body: form }), "k")).status, 413); // empty audio
});

test("mixed-script names are repaired from the app's facts, other text untouched", async () => {
  const { repairMixedScript, factNames } = await import("../supabase/functions/_shared/sarvam.ts");
  const names = factNames({ buyers: [{ rank: 1, name: "Sonipat APMC Mandi", kind: "", pricePerQuintal: 1, moneyInHand: 1 }], mandi: { referencePrice: 1, latestDate: null, top: [{ market: "Rewa APMC", district: "Rewa", state: "Madhya Pradesh", modalPrice: 1, date: "" }] } });
  assert.equal(repairMixedScript("सोनipat APMC मंडी सबसे अच्छी है।", names), "Sonipat APMC मंडी सबसे अच्छी है।");
  assert.equal(repairMixedScript("सोनीपत मंडी में ₹48,300", names), "सोनीपत मंडी में ₹48,300"); // already clean
  assert.equal(repairMixedScript("Rewa APMC ਵਿੱਚ", names), "Rewa APMC ਵਿੱਚ"); // separate words are fine
  assert.equal(repairMixedScript("अजीबxyz शब्द", names), "अजीबxyz शब्द"); // no confident match → unchanged
});

test("sentences are split for fast parallel speech, short ones merged", async () => {
  const { sentencesForSpeech } = await import("../supabase/functions/_shared/sarvam.ts");
  const long1 = "आपके बीस क्विंटल गेहूं के लिए सोनीपत मंडी सबसे अच्छी जगह है, वहाँ ₹48,300 मिलेंगे।";
  const long2 = "यह दूसरे विकल्प रीवा मंडी से पूरे चार सौ रुपये ज़्यादा है, इसलिए वहीं बेचना ठीक रहेगा।";
  // Long sentences are voiced separately (in parallel); a tiny one like "हाँ।" is merged into the next.
  assert.deepEqual(sentencesForSpeech(`हाँ। ${long1} ${long2}`), [`हाँ। ${long1}`, long2]);
  assert.ok(long1.length >= 60 && long2.length >= 60);
});

test("browser recording types are cleaned for Sarvam (the 'could not answer' bug)", async () => {
  const { sttUploadType, transcribe } = await import("../supabase/functions/_shared/sarvam.ts");
  assert.equal(sttUploadType("audio/webm;codecs=opus", "speech.webm"), "audio/webm"); // Chrome / Edge / Android
  assert.equal(sttUploadType("audio/ogg;codecs=opus", "speech.ogg"), "audio/ogg"); // Firefox
  assert.equal(sttUploadType("audio/mp4", "speech.m4a"), "audio/mp4"); // Safari / iPhone
  assert.equal(sttUploadType("", "speech.webm"), "audio/webm"); // unlabeled blob
  assert.equal(sttUploadType("audio/x-weird", "speech.bin"), "application/octet-stream");

  let sentType;
  const fetchImpl = async (_url, init) => {
    sentType = init.body.get("file").type;
    return new Response(JSON.stringify({ transcript: "ok" }), { status: 200 });
  };
  await transcribe(new Blob(["x"], { type: "audio/webm;codecs=opus" }), "speech.webm", "hi", { apiKey: "k", fetchImpl });
  assert.equal(sentType, "audio/webm");
});

test("voice-only languages use Sarvam's codes (Odia is od-IN) and the prompt asks a follow-up", async () => {
  const { SARVAM_LANGUAGE_CODE } = await import("../supabase/functions/_shared/sarvam.ts");
  assert.equal(SARVAM_LANGUAGE_CODE.or, "od-IN");
  assert.equal(SARVAM_LANGUAGE_CODE.ml, "ml-IN");
  const p = systemPrompt("gu", {});
  assert.match(p, /Gujarati \(Gujarati script\)/);
  assert.match(p, /ONE short, natural follow-up question/);
  assert.match(p, /Never ask again for something the farmer already told you/);
});

const post = (body) => new Request("http://x", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const chatSays = (...replies) => fakeSarvam({ "/v2/chat/completions": async (_init, n) => [200, { choices: [{ message: { content: replies[Math.min(n, replies.length) - 1] } }] }] });

test("figures are read in every script and checked against the facts and the farmer's words", async () => {
  const { numbersIn, ungroundedNumbers, dropSentencesWith } = await import("../supabase/functions/_shared/sarvam.ts");
  assert.deepEqual(numbersIn("₹२,४५० या ₹1,23,456.5, ੨੦ ਕੁਇੰਟਲ"), [2450, 123456.5, 20]);
  const facts = { mandi: { referencePrice: 2450, latestDate: "2026-12-11", top: [] } };
  const turns = [{ role: "user", content: "मेरे पास 150 क्विंटल है" }];
  // 2450 is in the facts, 150 in the farmer's words, 12 is too small to check; 2600 is invented.
  assert.deepEqual(ungroundedNumbers("भाव ₹२,४५० है, 150 क्विंटल, 12 दिसंबर 2026 तक। कल ₹2,600 था।", facts, turns), [2600]);
  assert.equal(dropSentencesWith("भाव ₹2,450 है। कल ₹2,600 था। और कुछ?", [2600]), "भाव ₹2,450 है। और कुछ?");
});

test("an answer with an invented figure is retried once, then the bad sentence is dropped", async () => {
  const { NO_FIGURE } = await import("../supabase/functions/_shared/sarvam.ts");
  const body = { type: "answer", language: "hi", turns: [{ role: "user", content: "गेहूं का भाव?" }], facts: { mandi: { referencePrice: 2450, latestDate: "2026-12-11", top: [] } } };

  const fixed = chatSays("आज भाव ₹2,600 है।", "आज भाव ₹2,450 है।");
  assert.equal((await handleVoiceRequest(post(body), "k", fixed.impl)).body.reply, "आज भाव ₹2,450 है।");
  assert.equal(fixed.calls.length, 2);
  assert.match(JSON.parse(fixed.calls[1].init.body).messages[0].content, /2600, which is not in the facts/);

  const stubborn = chatSays("आज भाव ₹2,600 है। बाकी भाव 'भाव' पेज पर हैं।");
  assert.equal((await handleVoiceRequest(post(body), "k", stubborn.impl)).body.reply, "बाकी भाव 'भाव' पेज पर हैं।");

  const nothingLeft = chatSays("आज भाव ₹2,600 है।");
  assert.equal((await handleVoiceRequest(post(body), "k", nothingLeft.impl)).body.reply, NO_FIGURE.hi);

  const clean = chatSays("आज भाव ₹2,450 है।");
  await handleVoiceRequest(post(body), "k", clean.impl);
  assert.equal(clean.calls.length, 1); // a grounded answer costs one call
});

test("understand: quantity in words and places, parsed defensively", async () => {
  const { parseUnderstood } = await import("../supabase/functions/_shared/sarvam.ts");
  const said = chatSays('<think>Karnal is in Haryana.</think>{"quantity": 12.5, "home": {"state": "Haryana", "district": "Karnal"}, "asked": null}');
  const r = await handleVoiceRequest(post({ type: "understand", text: "मैं करनाल से हूँ, साढ़े बारह क्विंटल गेहूं है" }), "k", said.impl);
  assert.deepEqual(r.body.understood, { quantity: 12.5, home: { state: "Haryana", district: "Karnal" }, asked: null });

  const none = { quantity: null, home: null, asked: null };
  assert.deepEqual(parseUnderstood("sorry, no JSON"), none);
  assert.deepEqual(parseUnderstood('{"quantity": -3, "home": {"state": ""}, "asked": {"state": null, "district": "null", "market": null}}'), none);
  assert.equal(parseUnderstood('{"quantity": "20"}').quantity, 20);
  assert.equal(parseUnderstood('{"quantity": 500000}').quantity, null);
  assert.deepEqual(parseUnderstood('{"asked": {"state": "Punjab"}}').asked, { state: "Punjab", district: null, market: null });
});
