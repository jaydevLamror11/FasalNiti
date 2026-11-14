"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { CatalogEntry, CommodityKey, MandiPricesResponse } from "../../supabase/functions/_shared/agmarknet";
import { supabase } from "./supabase";

export type { CatalogEntry, CommodityKey, MandiPricesResponse };
export type { MandiQuote } from "../../supabase/functions/_shared/agmarknet";

/**
 * Official AGMARKNET mandi prices, fetched through FasalNiti's backend (the government API
 * key never reaches the browser):
 *   - live site:  Supabase Edge Function `mandi-prices`
 *   - next dev:   local route /api/mandi-prices (reads DATA_GOV_IN_API_KEY from .env.local)
 *   - otherwise:  "not configured" — the UI says prices are unavailable (nothing is invented)
 */
export interface MandiQueryParams {
  /** Core crop key ("wheat", …) or "agm:<AGMARKNET commodity name>". */
  commodity: CommodityKey;
  state?: string;
  district?: string;
  variety?: string;
}

export type MandiEntry =
  | { status: "loading" }
  | { status: "error"; reason: "not_configured" | "network" }
  | { status: "ok"; data: MandiPricesResponse; receivedAt: number };

const CLIENT_CACHE_MS = 10 * 60_000;
const LOADING: MandiEntry = { status: "loading" };
const cache = new Map<string, MandiEntry>();
const inFlight = new Map<string, Promise<MandiEntry>>();
const listeners = new Set<() => void>();
let version = 0; // bumps whenever any cached entry changes

const keyOf = (q: MandiQueryParams) => JSON.stringify([q.commodity, q.state ?? "", q.district ?? "", q.variety ?? ""]);

/** The most recent commodity catalogue from any response (every commodity in the data). */
let latestCatalog: CatalogEntry[] = [];
const EMPTY_CATALOG: CatalogEntry[] = [];

function clean(q: MandiQueryParams) {
  return {
    commodity: q.commodity,
    ...(q.state ? { state: q.state } : {}),
    ...(q.district ? { district: q.district } : {}),
    ...(q.variety ? { variety: q.variety } : {}),
  };
}

async function request(q: MandiQueryParams): Promise<MandiEntry> {
  const params = clean(q);
  try {
    if (supabase) {
      const { data, error } = await supabase.functions.invoke("mandi-prices", { body: params });
      if (error || !data) return { status: "error", reason: "network" };
      return { status: "ok", data: data as MandiPricesResponse, receivedAt: Date.now() };
    }
    if (process.env.NODE_ENV === "development") {
      const res = await fetch(`/api/mandi-prices?${new URLSearchParams(params)}`, { cache: "no-store" });
      if (!res.ok) return { status: "error", reason: "network" };
      return { status: "ok", data: (await res.json()) as MandiPricesResponse, receivedAt: Date.now() };
    }
    return { status: "error", reason: "not_configured" };
  } catch {
    return { status: "error", reason: "network" };
  }
}

export function loadMandiPrices(q: MandiQueryParams, force = false): Promise<MandiEntry> {
  const key = keyOf(q);
  const cached = cache.get(key);
  if (!force && cached?.status === "ok" && Date.now() - cached.receivedAt < CLIENT_CACHE_MS) return Promise.resolve(cached);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const p = request(q).then((entry) => {
    cache.set(key, entry);
    if (entry.status === "ok" && entry.data.catalog?.length) latestCatalog = entry.data.catalog;
    version++;
    inFlight.delete(key);
    listeners.forEach((l) => l());
    return entry;
  });
  inFlight.set(key, p);
  return p;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useMandiPrices(q: MandiQueryParams): MandiEntry {
  const key = keyOf(q);
  const { commodity, state, district, variety } = q;
  useEffect(() => {
    void loadMandiPrices({ commodity, state, district, variety });
  }, [commodity, state, district, variety]);
  return useSyncExternalStore(subscribe, () => cache.get(key) ?? LOADING, () => LOADING);
}

/**
 * Typical current mandi price for a crop: the median modal price of the latest report date,
 * across all reporting mandis. Null when no reliable price is available (never a guess).
 */
export interface ReferencePrice {
  price: number | null;
  date: string | null;
  loading: boolean;
}

function referenceFrom(entry: MandiEntry | undefined): ReferencePrice {
  if (!entry || entry.status === "loading") return { price: null, date: null, loading: true };
  if (entry.status !== "ok" || !entry.data.summary) return { price: null, date: null, loading: false };
  return { price: entry.data.summary.referencePrice, date: entry.data.summary.latestDate, loading: false };
}

export function useReferencePrice(commodity: CommodityKey): ReferencePrice {
  return referenceFrom(useMandiPrices({ commodity }));
}

/** Reference prices for several commodities at once (e.g. every lot in "My stock"). */
export function useReferencePrices(commodities: CommodityKey[]): Record<CommodityKey, ReferencePrice> {
  const joined = [...new Set(commodities)].sort().join("\u0000");
  useEffect(() => {
    if (joined) joined.split("\u0000").forEach((commodity) => void loadMandiPrices({ commodity }));
  }, [joined]);
  useSyncExternalStore(subscribe, () => version, () => 0);
  return Object.fromEntries(commodities.map((c) => [c, referenceFrom(cache.get(keyOf({ commodity: c })))]));
}

/** Every commodity in the government data (empty until the first response arrives). */
export function useMandiCatalog(): CatalogEntry[] {
  return useSyncExternalStore(subscribe, () => latestCatalog, () => EMPTY_CATALOG);
}

/** "2026-11-12" → "12 Nov 2026" (shown the same in every language, unambiguous). */
export function formatReportDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[m - 1]} ${y}`;
}

/** ISO timestamp → "12 Nov 2026, 9:30 am" in India time. */
export function formatFetchTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}
