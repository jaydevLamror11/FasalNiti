"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_CULTIVATION_COST, DEFAULT_QUANTITY } from "./data";
import type { CommodityKey } from "../../supabase/functions/_shared/agmarknet";

/**
 * The farmer's current sale (crop, quantity, costs) shared by the calculator,
 * the "Your sale" panel and the assistant. Kept in memory for the visit.
 */
export interface SaleState {
  /** Commodity key: a core crop ("wheat", …) or "agm:<AGMARKNET name>" for any other crop. */
  crop: CommodityKey;
  quantityInput: string;
  costInput: string;
  transportPct: number;
}

const INITIAL: SaleState = {
  crop: "wheat",
  quantityInput: String(DEFAULT_QUANTITY),
  costInput: String(DEFAULT_CULTIVATION_COST),
  transportPct: 100,
};

let state = INITIAL;
const listeners = new Set<() => void>();

export const saleStore = {
  set(patch: Partial<SaleState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  reset() {
    saleStore.set(INITIAL);
  },
};

export function useSale(): SaleState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => INITIAL
  );
}

/** Parse a number input; empty or invalid becomes 0 and negatives are clamped. */
export const toNumber = (value: string) => Math.max(0, Number(value) || 0);
