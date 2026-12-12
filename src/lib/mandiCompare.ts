/**
 * Profit dashboard maths: compare government-reported mandi prices for the farmer's lot after
 * every cost on the way (transport, hamali, storage, aadhat), using the same net value engine as
 * the rest of FasalNiti. Pure functions (no React) so they are unit-tested.
 */
import type { BuyerOption, FinancialCalculation } from "@/types";
import type { MandiQuote } from "../../supabase/functions/_shared/agmarknet.ts";
import { calculateNetReturn } from "./calculator.ts";

export type Vehicle = "tractor" | "tempo" | "truck";

/** shortcut: typical north-India hire rates (Dec 2026 estimates), shown as editable defaults; replace with live rates if a source appears. */
export const VEHICLES: Record<Vehicle, { capacityQtl: number; ratePerKm: number }> = {
  tractor: { capacityQtl: 50, ratePerKm: 30 },
  tempo: { capacityQtl: 25, ratePerKm: 22 },
  truck: { capacityQtl: 100, ratePerKm: 45 },
};

export interface CostInputs {
  quantity: number; // quintals
  vehicle: Vehicle;
  ratePerKm: number; // ₹ per km per trip (hire incl. return)
  hamaliPerQtl: number; // loading/unloading, ₹ per quintal
  storagePerQtl: number; // ₹ per quintal before the sale
  aadhatPct: number; // commission, % of the sale
}

export interface MandiChoice {
  id: string;
  market: string;
  district: string;
  state: string;
  date: string;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  distanceKm: number;
}

export interface MandiResult {
  mandi: MandiChoice;
  trips: number;
  calc: FinancialCalculation;
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** shortcut: distance is a guess (same district ≈ 15 km, else ≈ 60 km) until mandis have coordinates; the farmer edits it. */
export const guessDistance = (sameDistrict: boolean) => (sameDistrict ? 15 : 60);

/**
 * One card per mandi from the latest reports: median modal of its newest date (several varieties
 * can be reported), the farmer's district first, then the highest price. At most `max`.
 */
export function pickMandis(rows: MandiQuote[], district: string, max = 4): MandiChoice[] {
  const byMarket = new Map<string, MandiQuote[]>();
  for (const r of rows) {
    const k = `${r.state}|${r.district}|${r.market}`;
    byMarket.set(k, [...(byMarket.get(k) ?? []), r]);
  }
  const choices = [...byMarket.entries()].map(([id, rs]) => {
    const date = rs.reduce((d, r) => (r.arrivalDate > d ? r.arrivalDate : d), "");
    const latest = rs.filter((r) => r.arrivalDate === date);
    return {
      id,
      market: rs[0].market,
      district: rs[0].district,
      state: rs[0].state,
      date,
      minPrice: Math.min(...latest.map((r) => r.minPrice)),
      modalPrice: median(latest.map((r) => r.modalPrice)),
      maxPrice: Math.max(...latest.map((r) => r.maxPrice)),
      distanceKm: guessDistance(rs[0].district === district),
    };
  });
  return choices
    .sort((a, b) => Number(b.district === district) - Number(a.district === district) || b.modalPrice - a.modalPrice)
    .slice(0, max);
}

export function tripsFor(quantity: number, vehicle: Vehicle) {
  return quantity > 0 ? Math.ceil(quantity / VEHICLES[vehicle].capacityQtl) : 0;
}

export function transportCost(distanceKm: number, quantity: number, vehicle: Vehicle, ratePerKm: number) {
  return distanceKm > 0 ? Math.round(tripsFor(quantity, vehicle) * distanceKm * ratePerKm) : 0;
}

/** Every mandi after all costs, most money in hand first. */
export function evaluateMandis(mandis: MandiChoice[], c: CostInputs, growingCost: number): MandiResult[] {
  return mandis
    .map((m) => {
      const gross = c.quantity * m.modalPrice;
      const buyer: BuyerOption = {
        id: m.id,
        name: m.market,
        buyerType: "mandi",
        location: `${m.district}, ${m.distanceKm} km`,
        distanceKm: m.distanceKm,
        quotedPricePerQuintal: m.modalPrice,
        freightCost: transportCost(m.distanceKm, c.quantity, c.vehicle, c.ratePerKm),
        gradingCost: 0,
        handlingCost: Math.round(c.hamaliPerQtl * c.quantity),
        storageCost: Math.round(c.storagePerQtl * c.quantity),
        marketFee: Math.round((gross * c.aadhatPct) / 100),
        otherDeductions: 0,
        spoilageRiskAllowance: 0,
        source: "mandiReference",
        referenceDate: m.date,
        referencePriceType: "modal",
      };
      return { mandi: m, trips: tripsFor(c.quantity, c.vehicle), calc: calculateNetReturn(buyer, c.quantity, growingCost) };
    })
    .sort((a, b) => b.calc.netSaleRealisation - a.calc.netSaleRealisation);
}

export type Verdict =
  | { kind: "nearestBest"; best: MandiResult }
  | { kind: "more"; best: MandiResult; nearest: MandiResult; more: number; extraTransport: number };

/** The best mandi against the nearest one — the comparison a farmer actually faces. */
export function verdict(results: MandiResult[]): Verdict | null {
  if (results.length < 2) return null;
  const best = results[0];
  const nearest = results.reduce((n, r) => (r.mandi.distanceKm < n.mandi.distanceKm ? r : n));
  if (nearest === best || nearest.calc.netSaleRealisation === best.calc.netSaleRealisation) return { kind: "nearestBest", best };
  return {
    kind: "more",
    best,
    nearest,
    more: best.calc.netSaleRealisation - nearest.calc.netSaleRealisation,
    extraTransport: best.calc.itemizedCosts.freight - nearest.calc.itemizedCosts.freight,
  };
}

/**
 * Sell now or hold: least-squares price slope over the reported days, as ₹/quintal per 30 days,
 * against the farmer's storage cost per quintal per month. Null with fewer than 3 report dates.
 */
export function holdSignal(trend: { date: string; modalPrice: number }[], holdCostPerQtlMonth: number) {
  if (trend.length < 3) return null;
  const t0 = Date.parse(trend[0].date);
  const xs = trend.map((p) => (Date.parse(p.date) - t0) / 86_400_000);
  const ys = trend.map((p) => p.modalPrice);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  if (den === 0) return null;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den;
  const monthlyRise = Math.round(slope * 30);
  return { monthlyRise, hold: monthlyRise > holdCostPerQtlMonth };
}
