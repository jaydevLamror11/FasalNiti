import type { Crop } from "./data";

/**
 * TYPICAL buyer limits ("fair average quality") used for a quick self-check.
 * They are approximate and vary by buyer, season and state — the buyer's or
 * warehouse's lab decides the final grade. Values are % by weight.
 */
export type QualityParam = "moisture" | "foreign" | "damaged" | "broken";

export const QUALITY_PARAMS: QualityParam[] = ["moisture", "foreign", "damaged", "broken"];

export const QUALITY_LIMITS: Record<Crop, Record<QualityParam, number>> = {
  wheat: { moisture: 12, foreign: 0.75, damaged: 2, broken: 6 },
  paddy: { moisture: 17, foreign: 1, damaged: 3, broken: 3 },
  mustard: { moisture: 8, foreign: 2, damaged: 2, broken: 2 },
  bajra: { moisture: 12, foreign: 1, damaged: 2, broken: 3 },
  maize: { moisture: 14, foreign: 1, damaged: 3, broken: 3 },
  cotton: { moisture: 8, foreign: 2, damaged: 2, broken: 2 },
  chana: { moisture: 12, foreign: 1, damaged: 3, broken: 4 },
};

export type Grade = "A" | "B" | "C";

export interface QualityResult {
  grade: Grade;
  /** How far each reading is above its limit (0 if within). */
  excess: Record<QualityParam, number>;
  /**
   * Expected weight cut, %. Common practice: excess moisture and excess foreign matter are
   * deducted from the weight one-for-one. Other defects usually lower the price instead.
   */
  weightCutPct: number;
}

export function checkQuality(crop: Crop, readings: Record<QualityParam, number>): QualityResult {
  const limits = QUALITY_LIMITS[crop];
  const excess = Object.fromEntries(
    QUALITY_PARAMS.map((p) => [p, Math.max(0, Math.round((readings[p] - limits[p]) * 100) / 100)])
  ) as Record<QualityParam, number>;

  const weightCutPct = Math.round((excess.moisture + excess.foreign) * 100) / 100;
  const worstRatio = Math.max(...QUALITY_PARAMS.map((p) => (limits[p] > 0 ? readings[p] / limits[p] : 0)));

  // A: everything within limits. B: something over, but by less than half the limit. C: worse.
  const grade: Grade = worstRatio <= 1 ? "A" : worstRatio <= 1.5 ? "B" : "C";
  return { grade, excess, weightCutPct };
}

// ---- Sell now or store? ----

export interface HoldInput {
  quantity: number;
  priceNow: number;
  priceLater: number;
  months: number;
  rentPerQtlMonth: number;
  /** 0 when no loan is taken. */
  loanPct: number;
  interestPctYear: number;
}

export function compareHold(i: HoldInput) {
  const sellNow = i.quantity * i.priceNow;
  const grossLater = i.quantity * i.priceLater;
  const rent = i.quantity * i.rentPerQtlMonth * i.months;
  const loanAmount = (sellNow * i.loanPct) / 100;
  const interest = (loanAmount * i.interestPctYear * i.months) / 1200;
  const storeAndSell = grossLater - rent - interest;
  // Price later at which storing equals selling now.
  const breakEvenPrice = i.quantity > 0 ? (sellNow + rent + interest) / i.quantity : 0;
  return {
    sellNow: Math.round(sellNow),
    storeAndSell: Math.round(storeAndSell),
    rent: Math.round(rent),
    interest: Math.round(interest),
    difference: Math.round(storeAndSell - sellNow),
    breakEvenPrice: Math.ceil(breakEvenPrice),
  };
}

// ---- Loan against stored crop ----

export function estimateLoan(cropValue: number, ltvPct: number, interestPctYear: number, months: number) {
  const loan = Math.floor((cropValue * ltvPct) / 100);
  const interest = Math.round((loan * interestPctYear * months) / 1200);
  return { loan, interest, repay: loan + interest };
}
