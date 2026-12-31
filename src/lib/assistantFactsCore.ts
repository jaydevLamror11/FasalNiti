/**
 * What the voice assistant may say, built only from FasalNiti's own data. Pure (no browser or
 * React), so the app and the voice test script (scripts/voice-eval.mjs) build identical facts.
 */
import type { PriceSummary, SummaryRow } from "../../supabase/functions/_shared/agmarknet.ts";
import type { AssistantFacts, MandiRow, Understood } from "../../supabase/functions/_shared/sarvam.ts";
import { holdSignal } from "./mandiCompare.ts";
import { QUALITY_LIMITS } from "./quality.ts";

/** Same default as the profit calculator's storage cost (₹ per quintal per month). */
export const HOLD_COST_PER_QTL_MONTH = 20;

export interface RankedOption {
  name: string;
  kind: string;
  pricePerQuintal: number;
  moneyInHand: number;
}

export interface FactsInput {
  cropKey: string;
  cropName: string;
  quantity: number;
  today?: string;
  /** All-India summary for the crop (latest report per mandi lot). */
  india: PriceSummary | null;
  /** The farmer's state — chosen by them, or picked by the app — and its summary. */
  area: { state: string; district: string | null; chosenByFarmer: boolean; summary: PriceSummary | null } | null;
  /** A place the farmer asked about in this question. */
  asked?: Understood["asked"];
  /** The farmer's comparison, best first (money in hand after costs). */
  ranked: RankedOption[];
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

/** "Sonipat APMC" / "APMC Mumbai " → "Sonipat" / "Mumbai" (the voice says "mandi" itself). */
const marketName = (m: string) => m.replace(/\bAPMC\b/gi, "").replace(/\s{2,}/g, " ").trim();

/** Loose place match for names heard by voice: "Hisar" = "Hissar", "Sonipat" = "Sonepat", "Delhi" ⊂ "NCT of Delhi", "Barwala" ⊂ "Barwala(Hisar)". */
const placeKey = (s: string) => {
  const letters = s.toLowerCase().replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
  return letters.slice(0, 1) + letters.slice(1).replace(/[aeiou]/g, "");
};
export const samePlace = (listed: string, heard: string) => {
  const [a, b] = [placeKey(listed), placeKey(heard)];
  return a === b || (b.length >= 3 && a.includes(b));
};

const rowOf = (r: SummaryRow): MandiRow => ({
  market: marketName(r.market),
  district: r.district,
  ...(r.variety && r.variety !== "Other" ? { variety: r.variety } : {}),
  modal: r.modalPrice,
  min: r.minPrice,
  max: r.maxPrice,
  date: r.arrivalDate,
  ...(r.prevModalPrice !== null ? { changeSincePrevious: r.modalPrice - r.prevModalPrice, previousDate: r.prevDate ?? undefined } : {}),
});

const byNewestThenPrice = (a: SummaryRow, b: SummaryRow) => b.arrivalDate.localeCompare(a.arrivalDate) || b.modalPrice - a.modalPrice;

/** Rows for a place the farmer named: market first, else district, else state. */
function rowsForPlace(rows: SummaryRow[], asked: NonNullable<Understood["asked"]>): { place: string; rows: SummaryRow[] } | null {
  const inState = asked.state ? rows.filter((r) => samePlace(r.state, asked.state!)) : rows;
  const tries: [string | null, (r: SummaryRow) => string][] = [
    [asked.market, (r) => marketName(r.market)],
    [asked.district, (r) => r.district],
  ];
  for (const [name, field] of tries) {
    const hit = name ? inState.filter((r) => samePlace(field(r), name)) : [];
    if (hit.length) return { place: `${name}, ${hit[0].state}`, rows: hit };
  }
  return asked.state && inState.length ? { place: inState[0].state, rows: inState } : null;
}

export function factsFrom(i: FactsInput): AssistantFacts {
  const indiaRows = i.india?.rows ?? [];

  // Every reporting state: its latest day's median and best-paying mandi.
  const states = new Map<string, SummaryRow[]>();
  for (const r of indiaRows) states.set(r.state, [...(states.get(r.state) ?? []), r]);
  const byState = [...states.entries()]
    .map(([state, rows]) => {
      const date = rows.reduce((d, r) => (r.arrivalDate > d ? r.arrivalDate : d), "");
      const latest = rows.filter((r) => r.arrivalDate === date);
      const best = latest.reduce((a, b) => (b.modalPrice > a.modalPrice ? b : a));
      return { state, median: median(latest.map((r) => r.modalPrice))!, bestMandi: marketName(best.market), bestPrice: best.modalPrice, mandis: new Set(rows.map((r) => r.market)).size, date };
    })
    .sort((a, b) => b.median - a.median)
    .slice(0, 30);

  let area: NonNullable<AssistantFacts["mandi"]>["area"] = null;
  if (i.area?.summary?.rows.length) {
    const s = i.area.summary;
    const district = i.area.district;
    const mine = (r: SummaryRow) => (district && r.district === district ? 0 : 1);
    const mandis = [...s.rows].sort((a, b) => mine(a) - mine(b) || byNewestThenPrice(a, b)).slice(0, 12).map(rowOf);
    const trend = s.trend.map((p) => ({ date: p.date, modalPrice: Math.round(p.modalPrice) }));
    const hold = holdSignal(trend, HOLD_COST_PER_QTL_MONTH);
    area = {
      state: i.area.state,
      district,
      chosenByFarmer: i.area.chosenByFarmer,
      median: s.referencePrice === null ? null : Math.round(s.referencePrice),
      latestDate: s.latestDate,
      mandis,
      valueOfQuantityAtMedian: s.referencePrice !== null && i.quantity > 0 ? Math.round(s.referencePrice * i.quantity) : null,
      trend,
      holdSignal: hold ? { priceChangePerMonth: hold.monthlyRise, storageCostPerMonth: HOLD_COST_PER_QTL_MONTH, holdingMayPay: hold.hold } : null,
    };
  }

  const asked = i.asked ? rowsForPlace(indiaRows, i.asked) : null;
  const q = i.cropKey in QUALITY_LIMITS ? QUALITY_LIMITS[i.cropKey as keyof typeof QUALITY_LIMITS] : null;

  return {
    crop: i.cropName,
    quantityQuintals: i.quantity,
    today: i.today,
    best: i.ranked[0]
      ? { name: i.ranked[0].name, moneyInHand: i.ranked[0].moneyInHand, moreThanNext: i.ranked[1] ? i.ranked[0].moneyInHand - i.ranked[1].moneyInHand : null }
      : null,
    buyers: i.ranked.slice(0, 4).map((r, n) => ({ rank: n + 1, ...r })),
    mandi: i.india
      ? {
          referencePrice: i.india.referencePrice === null ? null : Math.round(i.india.referencePrice),
          latestDate: i.india.latestDate,
          top: indiaRows.slice(0, 5).map((r) => ({ market: marketName(r.market), district: r.district, state: r.state, modalPrice: r.modalPrice, date: r.arrivalDate })),
          area,
          asked: asked ? { place: asked.place, mandis: [...asked.rows].sort(byNewestThenPrice).slice(0, 8).map(rowOf) } : null,
          byState,
        }
      : null,
    quality: q ? { moistureMaxPct: q.moisture, foreignMatterMaxPct: q.foreign, damagedMaxPct: q.damaged, brokenMaxPct: q.broken } : null,
  };
}
