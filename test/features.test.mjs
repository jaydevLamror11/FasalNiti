import assert from "node:assert/strict";
import test from "node:test";

import { checkQuality, compareHold, estimateLoan, QUALITY_LIMITS } from "../src/lib/quality.ts";
import { monthsBetween } from "../src/lib/localList.ts";

test("quality: readings at the limits are grade A with no cut", () => {
  for (const crop of Object.keys(QUALITY_LIMITS)) {
    const r = checkQuality(crop, { ...QUALITY_LIMITS[crop] });
    assert.equal(r.grade, "A", crop);
    assert.equal(r.weightCutPct, 0, crop);
  }
});

test("quality: excess moisture and dirt are cut from the weight one-for-one", () => {
  // wheat limits: moisture 12, foreign 0.75
  const r = checkQuality("wheat", { moisture: 14, foreign: 1.25, damaged: 1, broken: 2 });
  assert.equal(r.excess.moisture, 2);
  assert.equal(r.excess.foreign, 0.5);
  assert.equal(r.weightCutPct, 2.5);
  assert.equal(r.grade, "C"); // foreign matter is 1.67× its limit
});

test("quality: grade B for small excess, damaged grains don't cut weight", () => {
  const r = checkQuality("wheat", { moisture: 13, foreign: 0.5, damaged: 2.5, broken: 3 });
  assert.equal(r.grade, "B");
  assert.equal(r.weightCutPct, 1); // only the 1% extra moisture
});

test("sell now or store: rent and interest are subtracted, break-even is right", () => {
  const r = compareHold({ quantity: 20, priceNow: 2500, priceLater: 2700, months: 3, rentPerQtlMonth: 9, loanPct: 70, interestPctYear: 12 });
  assert.equal(r.sellNow, 50000);
  assert.equal(r.rent, 540); // 20 × 9 × 3
  assert.equal(r.interest, 1050); // 35,000 × 12% × 3/12
  assert.equal(r.storeAndSell, 54000 - 540 - 1050);
  assert.equal(r.difference, 52410 - 50000);
  // At the break-even price both options are equal (within rounding up to the next rupee).
  assert.equal(r.breakEvenPrice, Math.ceil((50000 + 540 + 1050) / 20));
});

test("sell now or store: no loan means no interest", () => {
  const r = compareHold({ quantity: 10, priceNow: 2000, priceLater: 2000, months: 2, rentPerQtlMonth: 10, loanPct: 0, interestPctYear: 12 });
  assert.equal(r.interest, 0);
  assert.equal(r.difference, -200);
});

test("loan estimate", () => {
  assert.deepEqual(estimateLoan(100000, 70, 12, 6), { loan: 70000, interest: 4200, repay: 74200 });
  assert.deepEqual(estimateLoan(0, 70, 12, 6), { loan: 0, interest: 0, repay: 0 });
});

test("months between dates counts part-months as full and never goes negative", () => {
  assert.equal(monthsBetween("2026-01-01", "2026-01-01"), 0);
  assert.equal(monthsBetween("2026-01-01", "2026-01-10"), 1);
  assert.equal(monthsBetween("2026-01-01", "2026-03-02"), 2); // exactly 60 days
  assert.equal(monthsBetween("2026-01-01", "2026-03-03"), 3); // 61 days
  assert.equal(monthsBetween("2026-05-01", "2026-01-01"), 0);
  assert.equal(monthsBetween("bad", "2026-01-01"), 0);
});
