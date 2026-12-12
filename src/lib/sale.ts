"use client";

import { useMemo } from "react";
import { rankBuyers } from "./calculator";
import { CROPS, type Crop } from "./data";
import { allTranslations, type TranslationKey } from "./i18n";
import { loadOffers, useMarketOffers } from "./offers";
import { toNumber, useSale } from "./saleStore";
import { useCustomBuyers } from "./storage";
import type { BuyerOption } from "@/types";
import type { CommodityKey } from "./commodity";

export function rankForSale(buyers: BuyerOption[], quantity: number, cost: number, transportPct: number) {
  const adjusted = buyers.map((b) => ({ ...b, freightCost: Math.round((b.freightCost * transportPct) / 100) }));
  return rankBuyers(adjusted, quantity, cost);
}

/**
 * Current sale + every buyer to compare (market offers for the crop + the farmer's own buyers),
 * ranked by money in hand. Shared by every Sell page.
 */
export function useRankedSale() {
  const sale = useSale();
  const market = useMarketOffers(sale.crop);
  const custom = useCustomBuyers();
  const buyers = useMemo(
    () => [...market.offers, ...custom.filter((b) => forCommodity(b, sale.crop))],
    [market.offers, custom, sale.crop]
  );
  const quantity = toNumber(sale.quantityInput);
  const cost = toNumber(sale.costInput);
  const ranked = useMemo(
    () => rankForSale(buyers, quantity, cost, sale.transportPct),
    [buyers, quantity, cost, sale.transportPct]
  );
  return { sale, buyers, quantity, cost, ranked, offersStatus: market.status };
}

/** Same comparison list, fetched on demand (used by the assistant when it switches crop). */
export async function comparisonBuyers(crop: CommodityKey, custom: BuyerOption[]): Promise<BuyerOption[]> {
  const market = await loadOffers(crop);
  return [...market.offers, ...custom.filter((b) => forCommodity(b, crop))];
}

/** A farmer's own entry belongs to one commodity (older untagged entries apply to all). */
export function forCommodity(b: BuyerOption, commodity: CommodityKey) {
  return !b.commodity || b.commodity === commodity;
}

// ---- Understanding what the farmer typed or said ----

/** Common romanised names farmers type, on top of every translated crop name. */
const CROP_ALIASES: Record<Crop, string[]> = {
  wheat: ["gehu", "gehun", "gehoon", "kanak"],
  paddy: ["dhan", "rice", "chawal", "jhona"],
  mustard: ["sarson", "sarso"],
  bajra: ["millet", "pearl millet"],
  maize: ["makka", "makki", "corn"],
  cotton: ["kapas", "narma"],
  chana: ["gram", "chickpea", "chane"],
};

// Zero digit of each Indian script we support: Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam.
const DIGIT_ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

function toWesternDigits(text: string) {
  return text.replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const zero = DIGIT_ZEROS.find((z) => code >= z && code <= z + 9)!;
    return String(code - zero);
  });
}

function cropNames(crop: Crop): string[] {
  return [...allTranslations(`crop.${crop}` as TranslationKey), ...CROP_ALIASES[crop]]
    .flatMap((name) => name.split(/[\/(),]/))
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
}

/**
 * Latin names must match as whole words ("rice" must not match inside "price").
 * Indian scripts don't have reliable word boundaries in regex, so use a plain substring match there.
 */
function mentions(text: string, name: string) {
  if (/^[\x00-\x7f]+$/.test(name)) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`).test(text);
  }
  return text.includes(name);
}

export interface ParsedRequest {
  quantity?: number;
  crop?: Crop;
}

/** Pull a quantity (first number) and a crop name out of free text in any supported language. */
export function parseSaleRequest(text: string): ParsedRequest {
  const normalised = toWesternDigits(text).toLowerCase().replace(/(\d),(\d)/g, "$1$2");
  const match = normalised.match(/\d+(?:\.\d+)?/);
  const quantity = match ? Number(match[0]) : undefined;
  const crop = CROPS.find((c) => cropNames(c).some((name) => mentions(normalised, name)));
  return {
    quantity: quantity && quantity > 0 && quantity <= 100000 ? quantity : undefined,
    crop,
  };
}
