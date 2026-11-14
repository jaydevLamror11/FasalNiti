import assert from "node:assert/strict";
import test from "node:test";

// Tests run against the real engine and data (Node strips TypeScript types natively).
import { calculateNetReturn, rankBuyers } from "../src/lib/calculator.ts";

const QTY = 20;
const CULTIVATION = 25000;

const mandi = {
  id: "mandi",
  name: "Sonipat APMC Mandi",
  buyerType: "mandi",
  location: "Sonipat, 8 km",
  distanceKm: 8,
  quotedPricePerQuintal: 2200,
  freightCost: 600,
  gradingCost: 0,
  handlingCost: 200,
  storageCost: 0,
  marketFee: 200,
  otherDeductions: 0,
  spoilageRiskAllowance: 0,
  source: "example",
};

const farMill = {
  ...mandi,
  id: "far-mill",
  name: "Kundli Flour Mill",
  buyerType: "processor",
  distanceKm: 42,
  quotedPricePerQuintal: 2450,
  freightCost: 4200,
  gradingCost: 800,
  handlingCost: 600,
  storageCost: 500,
  marketFee: 0,
  otherDeductions: 500,
};

test("20-quintal benchmark: the higher quote leaves less money in hand", () => {
  const a = calculateNetReturn(mandi, QTY, CULTIVATION);
  const b = calculateNetReturn(farMill, QTY, CULTIVATION);

  assert.equal(a.grossRevenue, 44000);
  assert.equal(a.totalSaleExpenses, 1000);
  assert.equal(a.netSaleRealisation, 43000);
  assert.equal(a.netProfit, 18000);

  assert.equal(b.grossRevenue, 49000);
  assert.equal(b.totalSaleExpenses, 6600);
  assert.equal(b.netSaleRealisation, 42400);
  assert.equal(b.netProfit, 17400);

  assert.equal(a.netProfit - b.netProfit, 600);
});

test("rankBuyers orders by money in hand, not by quoted price", () => {
  const ranked = rankBuyers([farMill, mandi], QTY, CULTIVATION);
  assert.deepEqual(
    ranked.map((r) => r.buyerId),
    ["mandi", "far-mill"]
  );
});

test("example buyers shown on the site rank the direct end buyer first", async () => {
  const { INITIAL_BUYERS, DEFAULT_QUANTITY, DEFAULT_CULTIVATION_COST } = await import("../src/lib/data.ts");
  const ranked = rankBuyers(INITIAL_BUYERS, DEFAULT_QUANTITY, DEFAULT_CULTIVATION_COST);
  assert.equal(ranked[0].buyerId, "buyer-direct-mill");
  assert.equal(ranked[0].netSaleRealisation, 46300);
  // Figures quoted in the voice answers (voice.a1) must match the engine.
  const byId = Object.fromEntries(ranked.map((r) => [r.buyerId, r.netSaleRealisation]));
  assert.equal(byId["buyer-local-mandi"], 43000);
  assert.equal(byId["buyer-distant-factory"], 42400);
});

test("server engine (Edge Functions) matches the browser engine exactly", async () => {
  const server = await import("../supabase/functions/_shared/calculator.ts");
  const { INITIAL_BUYERS } = await import("../src/lib/data.ts");
  const odd = { ...mandi, quotedPricePerQuintal: 2333.33, freightCost: 777.7, spoilageRiskAllowance: 123 };
  for (const buyer of [...INITIAL_BUYERS, mandi, farMill, odd]) {
    for (const [qty, cost] of [[20, 25000], [0, 0], [12.5, 0], [1000, 1]]) {
      const { buyerId, buyerName, ...browser } = calculateNetReturn(buyer, qty, cost);
      assert.ok(buyerId && buyerName);
      assert.deepEqual(server.calculateNetReturn(buyer, qty, cost), browser);
    }
  }
});

test("zero quantity is handled without dividing by zero", () => {
  const calc = calculateNetReturn({ ...mandi, freightCost: 0, handlingCost: 0, marketFee: 0 }, 0, 10000);
  assert.equal(calc.grossRevenue, 0);
  assert.equal(calc.netProfit, -10000);
  assert.equal(calc.netRealisationPerQuintal, 0);
  assert.equal(calc.netProfitPerQuintal, 0);
});
