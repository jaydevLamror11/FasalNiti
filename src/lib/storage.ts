"use client";

import { useSyncExternalStore } from "react";
import type { BuyerOption } from "@/types";

/**
 * Buyers the farmer types in themselves. They are for comparison only: saved in this
 * browser (localStorage) and NEVER sent to the server. Shared by every page through
 * useSyncExternalStore, so an edit on one page shows up instantly on the others
 * (Next.js keeps recently visited pages mounted).
 */
const STORAGE_KEY = "fasalniti_custom_buyers_v4";
const PREVIOUS_KEY = "fasalniti_buyers_v3"; // held examples + custom buyers together
const LEGACY_KEYS = ["fasalniti_buyer_options_v2", "fasalniti_farm_events_v2"];

const EMPTY: BuyerOption[] = [];
let cache: BuyerOption[] | null = null;
const listeners = new Set<() => void>();

function isBuyerList(value: unknown): value is BuyerOption[] {
  return (
    Array.isArray(value) &&
    value.every(
      (b) => b && typeof b.id === "string" && typeof b.name === "string" && typeof b.quotedPricePerQuintal === "number"
    )
  );
}

function read(key: string): BuyerOption[] | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const parsed: unknown = JSON.parse(raw);
  return isBuyerList(parsed) ? parsed : null;
}

function load(): BuyerOption[] {
  try {
    const current = read(STORAGE_KEY);
    if (current) return current.filter(isLocalSource);
    // One-time migration: keep only the farmer's own buyers from the previous format.
    const previous = read(PREVIOUS_KEY);
    localStorage.removeItem(PREVIOUS_KEY);
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    if (previous) {
      const mine = previous.filter((b) => b.source === "farmerEntered");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mine));
      return mine;
    }
  } catch {
    // Storage unavailable or corrupt — start empty.
  }
  return EMPTY;
}

function getSnapshot(): BuyerOption[] {
  if (cache === null) cache = load();
  return cache;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = load();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function commit(next: BuyerOption[]) {
  cache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Still works for this visit without storage.
  }
  listeners.forEach((l) => l());
}

/** Only the farmer's own entries live here — never official offers (those come from the server). */
function isLocalSource(b: BuyerOption) {
  return b.source === "farmerEntered" || b.source === "mandiReference";
}

function asLocal(buyer: BuyerOption): BuyerOption {
  return { ...buyer, source: buyer.source === "mandiReference" ? "mandiReference" : "farmerEntered", offerId: undefined };
}

export const customBuyersStore = {
  add(buyer: BuyerOption) {
    commit([...getSnapshot(), asLocal(buyer)]);
  },
  update(buyer: BuyerOption) {
    commit(getSnapshot().map((b) => (b.id === buyer.id ? asLocal(buyer) : b)));
  },
  remove(id: string) {
    commit(getSnapshot().filter((b) => b.id !== id));
  },
  clear() {
    commit(EMPTY);
  },
};

export function useCustomBuyers(): BuyerOption[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}
