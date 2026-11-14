"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { BuyerOption, BuyerType } from "@/types";
import { BUYER_TYPES, INITIAL_BUYERS } from "./data";
import { isCropKey, type CommodityKey } from "./commodity";
import { isLive, supabase } from "./supabase";

/**
 * Market offers for a crop.
 *  - Live mode: KYC-verified buyers' active offers from Supabase (RLS does the filtering).
 *  - Demo mode (no Supabase env vars): the example buyers.
 * Results are cached per crop for a few minutes and shared by every component.
 */
export type OffersStatus = "loading" | "ready" | "error";

export interface OffersEntry {
  status: OffersStatus;
  offers: BuyerOption[];
  fetchedAt: number;
}

const CACHE_MS = 5 * 60_000;
const LOADING: OffersEntry = { status: "loading", offers: [], fetchedAt: 0 };
const DEMO: OffersEntry = { status: "ready", offers: INITIAL_BUYERS, fetchedAt: 0 };
/** Example buyers are priced for wheat, so they are only shown for wheat. */
const NONE: OffersEntry = { status: "ready", offers: [], fetchedAt: 0 };
const demoFor = (commodity: CommodityKey) => (commodity === "wheat" ? DEMO : NONE);

const cache = new Map<CommodityKey, OffersEntry>();
const inFlight = new Map<CommodityKey, Promise<OffersEntry>>();
const listeners = new Set<() => void>();

const OFFER_COLUMNS =
  "id, crop, distance_km, quoted_price_per_quintal, freight_cost, grading_cost, handling_cost, storage_cost, " +
  "market_fee, other_deductions, spoilage_risk_allowance, min_quantity_quintals, max_quantity_quintals, " +
  "buyer:buyer_profiles(display_name, buyer_type, location)";

interface OfferRow {
  id: string;
  distance_km: number | string;
  quoted_price_per_quintal: number | string;
  freight_cost: number | string;
  grading_cost: number | string;
  handling_cost: number | string;
  storage_cost: number | string;
  market_fee: number | string;
  other_deductions: number | string;
  spoilage_risk_allowance: number | string;
  min_quantity_quintals: number | string;
  max_quantity_quintals: number | string | null;
  buyer: { display_name: string; buyer_type: string; location: string } | { display_name: string; buyer_type: string; location: string }[] | null;
}

function toBuyerOption(row: OfferRow): BuyerOption | null {
  const buyer = Array.isArray(row.buyer) ? row.buyer[0] : row.buyer;
  if (!buyer) return null; // buyer not visible (not verified) — skip
  const buyerType = (BUYER_TYPES as readonly string[]).includes(buyer.buyer_type) ? (buyer.buyer_type as BuyerType) : "endBuyer";
  return {
    id: `offer-${row.id}`,
    offerId: row.id,
    name: buyer.display_name,
    buyerType,
    location: buyer.location,
    distanceKm: Number(row.distance_km),
    quotedPricePerQuintal: Number(row.quoted_price_per_quintal),
    freightCost: Number(row.freight_cost),
    gradingCost: Number(row.grading_cost),
    handlingCost: Number(row.handling_cost),
    storageCost: Number(row.storage_cost),
    marketFee: Number(row.market_fee),
    otherDeductions: Number(row.other_deductions),
    spoilageRiskAllowance: Number(row.spoilage_risk_allowance),
    minQuantity: Number(row.min_quantity_quintals),
    maxQuantity: row.max_quantity_quintals === null ? null : Number(row.max_quantity_quintals),
    source: "official",
  };
}

function set(crop: CommodityKey, entry: OffersEntry) {
  cache.set(crop, entry);
  listeners.forEach((l) => l());
}

/** Load (or reuse cached) offers for a crop. Always resolves; errors become status "error". */
export function loadOffers(crop: CommodityKey): Promise<OffersEntry> {
  if (!supabase) return Promise.resolve(demoFor(crop));
  // Verified-buyer offers exist only for FasalNiti's core crops (database constraint).
  if (!isCropKey(crop)) return Promise.resolve(NONE);
  const cached = cache.get(crop);
  if (cached && cached.status === "ready" && Date.now() - cached.fetchedAt < CACHE_MS) return Promise.resolve(cached);
  const pending = inFlight.get(crop);
  if (pending) return pending;

  const client = supabase;
  const request = (async (): Promise<OffersEntry> => {
    try {
      const { data, error } = await client.from("buyer_offers").select(OFFER_COLUMNS).eq("crop", crop).limit(200);
      if (error) throw error;
      const offers = ((data ?? []) as unknown as OfferRow[]).map(toBuyerOption).filter((o): o is BuyerOption => o !== null);
      const entry: OffersEntry = { status: "ready", offers, fetchedAt: Date.now() };
      set(crop, entry);
      return entry;
    } catch (err) {
      console.error("Could not load offers", err);
      const entry: OffersEntry = { status: "error", offers: [], fetchedAt: Date.now() };
      set(crop, entry);
      return entry;
    } finally {
      inFlight.delete(crop);
    }
  })();
  inFlight.set(crop, request);
  return request;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMarketOffers(crop: CommodityKey): OffersEntry {
  useEffect(() => {
    void loadOffers(crop);
  }, [crop]);
  return useSyncExternalStore(
    subscribe,
    () => (isLive ? (isCropKey(crop) ? (cache.get(crop) ?? LOADING) : NONE) : demoFor(crop)),
    () => (isLive ? (isCropKey(crop) ? LOADING : NONE) : demoFor(crop))
  );
}
