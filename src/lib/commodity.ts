"use client";

import { useCallback } from "react";
import { useLanguage } from "@/context/LanguageContext";
import {
  agmarknetLabel,
  agmarknetNamesForKey,
  isCommodityKey,
  isCropKey,
  type CommodityKey,
  type CropKey,
} from "../../supabase/functions/_shared/agmarknet";
import { COMMODITY_NAMES } from "./i18n/commodityNames";
import { allTranslations, translate, type Language, type TranslationKey } from "./i18n";

export { isCommodityKey, isCropKey };
export type { CommodityKey, CropKey };

/** FasalNiti's core crops, shown first in every crop picker (translated in all languages). */
export const CORE_CROPS: CropKey[] = ["wheat", "paddy", "mustard", "bajra", "maize", "cotton", "chana"];

/** A commodity's name in a language: core crops use the app's translations; others the commodity dictionary. */
export function commodityLabel(key: CommodityKey, language: Language): string {
  if (isCropKey(key)) return translate(language, `crop.${key}` as TranslationKey);
  const name = agmarknetLabel(key);
  if (language === "en") return name;
  return COMMODITY_NAMES[name]?.[language] ?? name; // fall back to the official government name
}

/** Label in the current language. */
export function useCommodityLabel() {
  const { language } = useLanguage();
  return useCallback((key: CommodityKey) => commodityLabel(key, language), [language]);
}

/** English label (for emails to the FasalNiti team). */
export function commodityLabelEn(key: CommodityKey): string {
  return commodityLabel(key, "en");
}

/** Every name a farmer might type for this commodity, in all supported languages (lower-case). */
export function searchNames(key: CommodityKey): string[] {
  const names = new Set<string>();
  for (const gov of agmarknetNamesForKey(key)) {
    names.add(gov);
    const native = COMMODITY_NAMES[gov];
    if (native) Object.values(native).forEach((n) => names.add(n));
  }
  if (isCropKey(key)) allTranslations(`crop.${key}` as TranslationKey).forEach((n) => names.add(n));
  return [...names].map((n) => n.toLowerCase());
}

/**
 * Find which commodity a farmer mentioned in free speech/text (any supported language),
 * using every name we know for each commodity in the catalog. Prefers the longest match
 * ("onion green" over "onion"). Latin names must match as whole words ("rice" ≠ "price").
 */
export function detectCommodity(text: string, keys: CommodityKey[]): CommodityKey | null {
  const lower = text.toLowerCase();
  let best: { key: CommodityKey; length: number } | null = null;
  for (const key of keys) {
    for (const name of searchNames(key)) {
      const ascii = /^[\x00-\x7f]+$/.test(name);
      if (name.length < (ascii ? 3 : 2)) continue;
      const found = ascii
        ? new RegExp(`(^|[^a-z])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(lower)
        : lower.includes(name);
      if (found && (!best || name.length > best.length)) best = { key, length: name.length };
    }
  }
  return best?.key ?? null;
}
