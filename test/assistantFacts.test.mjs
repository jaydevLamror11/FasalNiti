import assert from "node:assert/strict";
import test from "node:test";

import { factsFrom } from "../src/lib/assistantFactsCore.ts";

const row = (o) => ({
  key: "wheat", crop: "wheat", commodity: "Wheat", variety: "Other", grade: "FAQ",
  state: "Haryana", district: "Karnal", market: "Karnal", arrivalDate: "2026-12-11",
  minPrice: 2400, maxPrice: 2500, modalPrice: 2450, prevModalPrice: null, prevDate: null, ...o,
});
const summary = (rows, extra = {}) => ({
  rows,
  options: { states: [...new Set(rows.map((r) => r.state))], districts: [...new Set(rows.map((r) => r.district))], varieties: [] },
  latestDate: "2026-12-11", mixedDates: false, referencePrice: null, trend: [], ...extra,
});

const haryana = [
  row({ district: "Sonipat", market: "Sonipat APMC", modalPrice: 2600 }),
  row({ district: "Hissar", market: "Barwala(Hisar)", modalPrice: 2500 }),
  row({ market: "Karnal APMC", prevModalPrice: 2400, prevDate: "2026-12-10" }),
];
const india = summary([
  ...haryana,
  row({ state: "Punjab", district: "Ludhiana", market: "Khanna", modalPrice: 2550 }),
  row({ state: "Punjab", district: "Patiala", market: "Rajpura", modalPrice: 2500 }),
  row({ state: "NCT of Delhi", district: "Delhi", market: "Narela", modalPrice: 2580 }),
], { referencePrice: 2525 });
const trend = [{ date: "2026-12-01", modalPrice: 2400, reports: 3 }, { date: "2026-12-06", modalPrice: 2450, reports: 3 }, { date: "2026-12-11", modalPrice: 2500, reports: 3 }];
const base = {
  cropKey: "wheat", cropName: "Wheat", quantity: 20, india, ranked: [],
  area: { state: "Haryana", district: "Karnal", chosenByFarmer: true, summary: summary(haryana, { referencePrice: 2500, trend }) },
};

test("facts: the farmer's own district first, named as farmers say it, with what their crop is worth", () => {
  const { mandi, quality } = factsFrom(base);
  const area = mandi.area;
  assert.deepEqual(area.mandis[0], { market: "Karnal", district: "Karnal", modal: 2450, min: 2400, max: 2500, date: "2026-12-11", changeSincePrevious: 50, previousDate: "2026-12-10" });
  assert.equal(area.mandis[1].market, "Sonipat"); // then the rest of the state, best price first
  assert.equal(area.median, 2500);
  assert.equal(area.valueOfQuantityAtMedian, 50000);
  // ₹100 rise over 10 days ≈ ₹300 a month, more than ₹20 a month storage.
  assert.deepEqual(area.holdSignal, { priceChangePerMonth: 300, storageCostPerMonth: 20, holdingMayPay: true });
  assert.deepEqual(mandi.byState.map((s) => [s.state, s.median, s.bestMandi]), [["NCT of Delhi", 2580, "Narela"], ["Punjab", 2525, "Khanna"], ["Haryana", 2500, "Sonipat"]]);
  assert.equal(quality.moistureMaxPct, 12);
  assert.ok(JSON.stringify(factsFrom(base)).length < 16000); // fits the voice backend's limit
});

test("facts: a place asked about by voice matches AGMARKNET's spelling", () => {
  const asked = (a) => factsFrom({ ...base, asked: { state: null, district: null, market: null, ...a } }).mandi.asked;
  assert.equal(asked({ district: "Hisar" }).place, "Hisar, Haryana"); // AGMARKNET: "Hissar"
  assert.deepEqual(asked({ state: "Delhi" }).mandis.map((m) => m.market), ["Narela"]); // AGMARKNET: "NCT of Delhi"
  assert.deepEqual(asked({ state: "Haryana", market: "Barwala" }).mandis.map((m) => m.market), ["Barwala(Hisar)"]);
  assert.deepEqual(asked({ state: "Punjab" }).mandis.map((m) => m.market), ["Khanna", "Rajpura"]);
  assert.equal(asked({ district: "Mumbai" }), null);
});

test("facts: no prices yet means no invented area, and a crop without limits has no quality line", () => {
  const f = factsFrom({ ...base, cropKey: "agm:Onion", india: null, area: null });
  assert.equal(f.mandi, null);
  assert.equal(f.quality, null);
});
