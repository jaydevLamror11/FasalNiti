"use client";

import { useSyncExternalStore } from "react";

/** The farmer's area (AGMARKNET state + optional district), remembered on this phone. */
export interface Place {
  state: string;
  district: string;
}

const KEY = "fasalniti_place";
const EMPTY: Place = { state: "", district: "" };
let place: Place = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { state?: unknown; district?: unknown } | null;
    if (saved && typeof saved.state === "string") place = { state: saved.state, district: typeof saved.district === "string" ? saved.district : "" };
  } catch {
    // storage unavailable or corrupted: start fresh
  }
}

export const placeStore = {
  set(next: Place) {
    place = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // storage unavailable: keep it for this visit
    }
    listeners.forEach((l) => l());
  },
};

export function usePlace(): Place {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return place;
    },
    () => EMPTY
  );
}

/**
 * The state to show prices for: the farmer's choice if mandis there report this crop, else Haryana
 * (FasalNiti's home), else the state with the most reports. Empty while nothing is known.
 */
export function effectiveState(chosen: string, reportingStates: string[], rows: { state: string }[]): string {
  if (reportingStates.includes(chosen)) return chosen;
  if (reportingStates.includes("Haryana")) return "Haryana";
  const counts = new Map<string, number>();
  rows.forEach((r) => counts.set(r.state, (counts.get(r.state) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
