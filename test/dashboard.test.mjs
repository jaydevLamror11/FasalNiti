import assert from "node:assert/strict";
import test from "node:test";

import { evaluateMandis, holdSignal, pickMandis, transportCost, verdict } from "../src/lib/mandiCompare.ts";
import { summarize } from "../supabase/functions/_shared/agmarknet.ts";

const q = (market, district, date, modal, extra = {}) => ({
  key: "wheat", crop: "wheat", commodity: "Wheat", variety: "Dara", grade: "FAQ", state: "Haryana",
  district, market, arrivalDate: date, minPrice: modal - 100, maxPrice: modal + 100, modalPrice: modal, ...extra,
});

test("transport: trips by vehicle capacity × km × rate", () => {
  assert.equal(transportCost(20, 60, "tractor", 30), 2 * 20 * 30); // 60 qtl → 2 tractor trips
  assert.equal(transportCost(20, 50, "tractor", 30), 600);
  assert.equal(transportCost(0, 50, "truck", 45), 0);
  assert.equal(transportCost(10, 0, "truck", 45), 0);
});

test("mandis: farmer's district first, one card per market (median of newest date)", () => {
  const rows = [
    q("Sonipat", "Sonipat", "2026-12-11", 2400),
    q("Sonipat", "Sonipat", "2026-12-11", 2500, { variety: "Other" }),
    q("Sonipat", "Sonipat", "2026-12-09", 9999), // older report ignored
    q("Karnal", "Karnal", "2026-12-11", 2600),
    q("Panipat", "Panipat", "2026-12-11", 2550),
  ];
  const m = pickMandis(rows, "Sonipat");
  assert.deepEqual(m.map((x) => x.market), ["Sonipat", "Karnal", "Panipat"]);
  assert.equal(m[0].modalPrice, 2450);
  assert.equal(m[0].distanceKm, 15);
  assert.equal(m[1].distanceKm, 60);
});

test("net money: every cost deducted; best vs nearest verdict", () => {
  const near = { id: "a", market: "Near", district: "D", state: "S", date: "2026-12-11", minPrice: 0, modalPrice: 2200, maxPrice: 0, distanceKm: 10 };
  const far = { ...near, id: "b", market: "Far", modalPrice: 2450, distanceKm: 80 };
  const costs = { quantity: 20, vehicle: "tractor", ratePerKm: 30, hamaliPerQtl: 10, storagePerQtl: 0, aadhatPct: 2 };
  const [best, second] = evaluateMandis([near, far], costs, 0);
  // Far: 49,000 − transport 2,400 − hamali 200 − aadhat 980 = 45,420
  assert.equal(best.mandi.market, "Far");
  assert.equal(best.calc.netSaleRealisation, 49000 - 2400 - 200 - 980);
  // Near: 44,000 − 300 − 200 − 880 = 42,620
  assert.equal(second.calc.netSaleRealisation, 44000 - 300 - 200 - 880);
  const v = verdict([best, second]);
  assert.equal(v.kind, "more");
  assert.equal(v.more, 45420 - 42620);
  assert.equal(v.extraTransport, 2100);
  assert.equal(verdict([second]), null);
});

test("hold signal: rising faster than storage cost → hold; needs 3+ days", () => {
  const rising = ["2026-12-05", "2026-12-06", "2026-12-07"].map((date, i) => ({ date, modalPrice: 2400 + i * 10 }));
  assert.deepEqual(holdSignal(rising, 20), { monthlyRise: 300, hold: true });
  assert.equal(holdSignal(rising, 400).hold, false);
  assert.equal(holdSignal(rising.slice(0, 2), 20), null);
});

test("summary trend: median modal per report date, oldest first, filtered by state", () => {
  const rows = [
    q("A", "X", "2026-12-10", 2400), q("B", "X", "2026-12-10", 2600), q("A", "X", "2026-12-11", 2500),
    q("C", "Y", "2026-12-11", 9000, { state: "Punjab" }),
  ];
  const s = summarize(rows, { commodity: "wheat", state: "Haryana" });
  assert.deepEqual(s.trend, [
    { date: "2026-12-10", modalPrice: 2500, reports: 2 },
    { date: "2026-12-11", modalPrice: 2500, reports: 1 },
  ]);
});
