import assert from "node:assert/strict";
import test from "node:test";

import {
  AGMARKNET_RESOURCE_ID,
  AgmarknetError,
  agmarknetNamesForKey,
  buildCatalog,
  commodityKeyForName,
  fetchAgmarknet,
  indiaToday,
  isCommodityKey,
  normalizeRecord,
  normalizeRecords,
  parseArrivalDate,
  parsePrice,
  summarize,
} from "../supabase/functions/_shared/agmarknet.ts";
import { calculateNetReturn } from "../src/lib/calculator.ts";

// Records in the exact shape returned by the live API (verified 12 Nov 2026).
const rec = (over = {}) => ({
  state: "Madhya Pradesh",
  district: "Rewa",
  market: "Rewa APMC",
  commodity: "Wheat",
  variety: "Mill Quality",
  grade: "FAQ",
  arrival_date: "12/11/2026",
  min_price: 2600,
  max_price: 2650,
  modal_price: 2610,
  ...over,
});

test("uses the official resource id", () => {
  assert.equal(AGMARKNET_RESOURCE_ID, "9ef84268-d588-465a-a308-a864a43d0070");
});

test("arrival_date DD/MM/YYYY is parsed and impossible dates are rejected", () => {
  assert.equal(parseArrivalDate("12/11/2026"), "2026-11-12");
  assert.equal(parseArrivalDate("29/02/2028"), "2028-02-29"); // leap year
  assert.equal(parseArrivalDate("29/02/2026"), null);
  assert.equal(parseArrivalDate("31/04/2026"), null);
  assert.equal(parseArrivalDate("2026-11-12"), null);
  assert.equal(parseArrivalDate(""), null);
  assert.equal(parseArrivalDate(undefined), null);
});

test("prices: missing values are never treated as zero", () => {
  assert.equal(parsePrice(2400), 2400);
  assert.equal(parsePrice("2400"), 2400);
  assert.equal(parsePrice(2450.5), 2450.5);
  for (const bad of [0, -5, "", "NA", null, undefined, NaN, Infinity]) assert.equal(parsePrice(bad), null, String(bad));
});

test("a valid record normalises with its commodity key", () => {
  const r = normalizeRecord(rec());
  assert.ok("quote" in r);
  assert.deepEqual(r.quote, {
    key: "wheat",
    crop: "wheat",
    commodity: "Wheat",
    variety: "Mill Quality",
    grade: "FAQ",
    state: "Madhya Pradesh",
    district: "Rewa",
    market: "Rewa APMC",
    arrivalDate: "2026-11-12",
    minPrice: 2600,
    maxPrice: 2650,
    modalPrice: 2610,
  });
});

test("every AGMARKNET commodity is supported, not just the core crops", () => {
  const onion = normalizeRecord(rec({ commodity: "Onion", variety: "Red", min_price: 1800, max_price: 2200, modal_price: 2000 }));
  assert.ok("quote" in onion);
  assert.equal(onion.quote.key, "agm:Onion");
  assert.equal(onion.quote.crop, null);
  assert.equal(commodityKeyForName("Paddy(Fine/Superfine/Grade A)"), "paddy");
  assert.equal(commodityKeyForName("Bengal Gram(Gram)(Whole)"), "chana");
  assert.deepEqual(agmarknetNamesForKey("paddy"), ["Paddy(Common)", "Paddy(Fine/Superfine/Grade A)"]);
  assert.deepEqual(agmarknetNamesForKey("agm:Onion"), ["Onion"]);
  assert.ok(isCommodityKey("wheat") && isCommodityKey("agm:Red gram/Arhar/Tur(whole)"));
  assert.ok(!isCommodityKey("agm:") && !isCommodityKey("rice") && !isCommodityKey("agm: Onion"));
});

test("invalid records are rejected with a reason", () => {
  const reason = (over) => {
    const r = normalizeRecord(rec(over));
    return "reject" in r ? r.reject : "ok";
  };
  assert.equal(reason({ market: "" }), "missing_field");
  assert.equal(reason({ arrival_date: "31/02/2026" }), "bad_date");
  assert.equal(reason({ modal_price: "NA" }), "bad_price");
  assert.equal(reason({ min_price: 0 }), "bad_price");
  assert.equal(reason({ min_price: 2700 }), "price_order"); // min above modal
  assert.equal(reason({ min_price: 26, max_price: 27, modal_price: 26 }), "out_of_range"); // ₹/kg-like value for wheat
  assert.equal(reason({ commodity: "Onion", min_price: 1, max_price: 2_000_000, modal_price: 2 }), "out_of_range");
});

test("duplicates collapse, conflicting duplicates are dropped", () => {
  const { quotes, stats } = normalizeRecords([
    rec(),
    rec(), // exact duplicate
    rec({ market: "Sidhi APMC", modal_price: 2465, min_price: 2460, max_price: 2465 }),
    rec({ market: "Sidhi APMC", modal_price: 2500, min_price: 2460, max_price: 2550 }), // same lot, different price
  ]);
  assert.equal(stats.duplicates, 1);
  assert.equal(stats.conflicts, 2);
  assert.deepEqual(quotes.map((q) => q.market), ["Rewa APMC"]);
});

test("per-commodity outliers (>10× from that day's median) are excluded", () => {
  const onion = (market, price) => rec({ commodity: "Onion", market, min_price: price, max_price: price, modal_price: price });
  const { quotes, stats } = normalizeRecords([
    onion("A", 2000), onion("B", 2100), onion("C", 1900), onion("D", 2050), onion("E", 1950),
    onion("F", 25), // looks like ₹ per kg — rejected, not converted
  ]);
  assert.equal(stats.rejected.outlier, 1);
  assert.equal(quotes.length, 5);
});

test("summarize: filters by crop, state, district and variety; latest report per lot", () => {
  const raws = [
    rec(),
    rec({ market: "Sidhi APMC", district: "Sidhi", min_price: 2460, max_price: 2465, modal_price: 2465 }),
    rec({ arrival_date: "10/11/2026", modal_price: 2500, min_price: 2500, max_price: 2500 }), // older report of Rewa lot
    rec({ state: "Punjab", district: "Ludhiana", market: "Khanna APMC", variety: "Dara", min_price: 2550, max_price: 2600, modal_price: 2580 }),
    rec({ commodity: "Paddy(Common)", variety: "Paddy", min_price: 2400, max_price: 2400, modal_price: 2400 }),
  ];
  const { quotes } = normalizeRecords(raws);

  const all = summarize(quotes, { commodity: "wheat" });
  assert.equal(all.rows.length, 3); // older Rewa report superseded, paddy excluded
  assert.deepEqual(all.options.states, ["Madhya Pradesh", "Punjab"]);
  assert.equal(all.latestDate, "2026-11-12");
  assert.equal(all.mixedDates, false);
  assert.equal(all.referencePrice, 2580); // median of 2465, 2580, 2610

  const mp = summarize(quotes, { commodity: "wheat", state: "Madhya Pradesh" });
  assert.deepEqual(mp.options.districts, ["Rewa", "Sidhi"]);
  assert.equal(mp.rows.length, 2);

  const sidhi = summarize(quotes, { commodity: "wheat", state: "Madhya Pradesh", district: "Sidhi" });
  assert.deepEqual(sidhi.rows.map((r) => r.market), ["Sidhi APMC"]);

  const dara = summarize(quotes, { commodity: "wheat", variety: "Dara" });
  assert.deepEqual(dara.rows.map((r) => r.market), ["Khanna APMC"]);

  const none = summarize(quotes, { commodity: "agm:Onion" });
  assert.equal(none.rows.length, 0);
  assert.equal(none.referencePrice, null); // unavailable, never zero
});

test("summarize discloses mixed report dates", () => {
  const { quotes } = normalizeRecords([
    rec(),
    rec({ market: "Old APMC", arrival_date: "08/11/2026", min_price: 2400, max_price: 2400, modal_price: 2400 }),
  ]);
  const s = summarize(quotes, { commodity: "wheat" });
  assert.equal(s.mixedDates, true);
  assert.equal(s.latestDate, "2026-11-12");
  assert.equal(s.referencePrice, 2610); // reference uses the latest date only
});

test("catalog lists every commodity, grouping core crops' names", () => {
  const { quotes } = normalizeRecords([
    rec({ commodity: "Paddy(Common)", min_price: 2400, max_price: 2400, modal_price: 2400 }),
    rec({ commodity: "Paddy(Fine/Superfine/Grade A)", market: "X", min_price: 2600, max_price: 2600, modal_price: 2600 }),
    rec({ commodity: "Onion", min_price: 2000, max_price: 2000, modal_price: 2000 }),
  ]);
  const catalog = buildCatalog(quotes);
  assert.deepEqual(catalog.map((c) => [c.key, c.reports]), [["paddy", 2], ["agm:Onion", 1]]);
});

test("mandi reference price feeds the net value engine (gross − costs, no double counting)", () => {
  const { quotes } = normalizeRecords([rec()]);
  const q = quotes[0];
  const option = {
    id: "m1",
    name: q.market,
    buyerType: "mandi",
    location: `${q.district}, ${q.state}`,
    distanceKm: 0,
    quotedPricePerQuintal: q.modalPrice,
    freightCost: 800,
    gradingCost: 0,
    handlingCost: 200,
    storageCost: 0,
    marketFee: 150,
    otherDeductions: 0,
    spoilageRiskAllowance: 0,
    source: "mandiReference",
  };
  const r = calculateNetReturn(option, 20, 0);
  assert.equal(r.grossRevenue, 20 * 2610);
  assert.equal(r.totalSaleExpenses, 1150);
  assert.equal(r.netSaleRealisation, 52200 - 1150);
});

// ---- fetching: pagination, errors, retries ----

function fakeFetch(pages, { status = 200 } = {}) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const offset = Number(new URL(url).searchParams.get("offset"));
    const body = pages[offset];
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  return { impl, calls };
}

test("fetch: paginates until total, sends key and filters, never mutates units", async () => {
  const page = (records) => ({ status: "ok", total: 3, count: records.length, updated_date: "2026-11-12T03:00:26Z", records });
  const { impl, calls } = fakeFetch({ 0: page([rec(), rec({ market: "B" })]), 2: page([rec({ market: "C" })]) });
  const r = await fetchAgmarknet({ apiKey: "test-key", pageSize: 2, filters: { commodity: "Wheat" }, fetchImpl: impl, sleep: async () => {} });
  assert.equal(r.records.length, 3);
  assert.equal(r.pages, 2);
  assert.equal(r.sourceUpdatedAt, "2026-11-12T03:00:26Z");
  const u = new URL(calls[0]);
  assert.equal(u.origin + u.pathname, "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070");
  assert.equal(u.searchParams.get("api-key"), "test-key");
  assert.equal(u.searchParams.get("format"), "json");
  assert.equal(u.searchParams.get("filters[commodity]"), "Wheat");
});

test("fetch: missing key, bad key, bad format and server errors are reported, not hidden", async () => {
  await assert.rejects(fetchAgmarknet({ apiKey: "" }), (e) => e instanceof AgmarknetError && e.code === "not_configured");

  const unauthorized = async () => new Response(JSON.stringify({ error: "Invalid API key" }), { status: 403 });
  await assert.rejects(fetchAgmarknet({ apiKey: "x", fetchImpl: unauthorized }), (e) => e.code === "unauthorized");

  const badShape = async () => new Response(JSON.stringify({ status: "ok", records: "nope" }), { status: 200 });
  await assert.rejects(fetchAgmarknet({ apiKey: "x", fetchImpl: badShape }), (e) => e.code === "bad_response");

  let calls = 0;
  const flaky = async () => {
    calls++;
    return new Response("{}", { status: 503 });
  };
  await assert.rejects(fetchAgmarknet({ apiKey: "x", fetchImpl: flaky, retries: 2, sleep: async () => {} }), (e) => e.code === "upstream");
  assert.equal(calls, 3); // first try + 2 retries
});

test("fetch: retries a 429 then succeeds; gives up with rate_limited", async () => {
  let n = 0;
  const once429 = async () =>
    ++n === 1
      ? new Response("{}", { status: 429, headers: { "retry-after": "1" } })
      : new Response(JSON.stringify({ status: "ok", total: 1, records: [rec()] }), { status: 200 });
  const waits = [];
  const ok = await fetchAgmarknet({ apiKey: "x", fetchImpl: once429, sleep: async (ms) => void waits.push(ms) });
  assert.equal(ok.records.length, 1);
  assert.deepEqual(waits, [1000]); // honoured Retry-After

  const always429 = async () => new Response("{}", { status: 429 });
  await assert.rejects(fetchAgmarknet({ apiKey: "x", fetchImpl: always429, retries: 1, sleep: async () => {} }), (e) => e.code === "rate_limited");
});

test("fetch: a request that hangs times out", async () => {
  const hang = (url, init) =>
    new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
  await assert.rejects(fetchAgmarknet({ apiKey: "x", fetchImpl: hang, timeoutMs: 20, retries: 0 }), (e) => e.code === "timeout");
});

test("India date is used for 'today'", () => {
  assert.equal(indiaToday(new Date("2026-11-11T19:00:00Z")), "2026-11-12"); // 00:30 IST
  assert.equal(indiaToday(new Date("2026-11-12T10:00:00Z")), "2026-11-12");
});

test("summarize: each row carries its lot's previous report (for the up/down chip)", () => {
  const { quotes } = normalizeRecords([
    rec({ arrival_date: "10/11/2026", min_price: 2500, max_price: 2500, modal_price: 2500 }),
    rec(), // newest Rewa report (2610), arrives between the older two
    rec({ arrival_date: "08/11/2026", min_price: 2450, max_price: 2450, modal_price: 2450 }),
    rec({ market: "Sidhi APMC", district: "Sidhi", min_price: 2460, max_price: 2465, modal_price: 2465 }),
  ]);
  const byMarket = Object.fromEntries(summarize(quotes, { commodity: "wheat" }).rows.map((r) => [r.market, r]));
  assert.equal(byMarket["Rewa APMC"].modalPrice, 2610);
  assert.equal(byMarket["Rewa APMC"].prevModalPrice, 2500); // the report just before, not the oldest
  assert.equal(byMarket["Rewa APMC"].prevDate, "2026-11-10");
  assert.equal(byMarket["Sidhi APMC"].prevModalPrice, null); // one report only: no change shown
});

test("demo prices use the exact AGMARKNET record shape and all pass validation", async () => {
  const { demoAgmarknetRecords } = await import("../src/lib/agmarknetDemo.ts");
  const raws = demoAgmarknetRecords("2026-11-12");
  const { quotes, stats } = normalizeRecords(raws);
  assert.ok(raws.length > 100);
  assert.equal(quotes.length, raws.length);
  assert.ok(Object.values(stats.rejected).every((n) => n === 0));
  assert.equal(new Set(quotes.map((q) => q.arrivalDate)).size, 7);
  for (const crop of ["wheat", "paddy", "mustard", "cotton", "agm:Onion", "agm:Potato", "agm:Tomato"]) {
    assert.ok(summarize(quotes, { commodity: crop }).rows.length > 0, crop);
  }
});
