"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { CORE_CROPS, isCropKey, searchNames, useCommodityLabel, type CommodityKey } from "@/lib/commodity";
import { loadMandiPrices, useMandiCatalog } from "@/lib/mandiApi";

const TOP_EXTRA = 8; // most-reported non-core commodities shown as quick buttons

/**
 * Crop picker covering EVERY commodity in the government (AGMARKNET) data:
 * FasalNiti's core crops first, then the most-reported others, then a search box over all.
 */
export default function CommodityPicker({
  value,
  onChange,
  label,
}: {
  value: CommodityKey;
  onChange: (key: CommodityKey) => void;
  label?: string;
}) {
  const { t } = useLanguage();
  const labelOf = useCommodityLabel();
  const catalog = useMandiCatalog();
  const [query, setQuery] = useState("");

  // Make sure the full government crop list is loaded on every page that shows this picker.
  useEffect(() => {
    void loadMandiPrices({ commodity: value });
  }, [value]);

  const reportsByKey = useMemo(() => new Map(catalog.map((c) => [c.key, c.reports])), [catalog]);
  const common = useMemo(() => {
    const extra = catalog
      .filter((c) => !isCropKey(c.key))
      .slice(0, TOP_EXTRA)
      .map((c) => c.key);
    const keys: CommodityKey[] = [...CORE_CROPS, ...extra];
    if (!keys.includes(value)) keys.push(value); // always show the current choice
    return keys;
  }, [catalog, value]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    // Match the government name(s) and the crop's name in every supported language.
    return catalog.filter((c) => [...searchNames(c.key), ...c.names.map((n) => n.toLowerCase())].some((n) => n.includes(q))).slice(0, 40);
  }, [catalog, query]);

  const chip = (key: CommodityKey) => {
    const active = key === value;
    const reports = reportsByKey.get(key);
    return (
      <button
        key={key}
        type="button"
        aria-pressed={active}
        onClick={() => {
          onChange(key);
          setQuery("");
        }}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-bold transition-colors ${
          active ? "border-leaf bg-leaf-soft text-ink" : "border-line bg-surface text-ink hover:border-leaf"
        }`}
      >
        {active && <Check className="h-4 w-4 text-leaf" aria-hidden />}
        {labelOf(key)}
        {reports !== undefined && <span className="text-xs font-semibold text-ink-soft">{reports}</span>}
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <p className="font-semibold text-ink">{label ?? t("picker.common")}</p>
      <div className="flex flex-wrap gap-2">{common.map(chip)}</div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("picker.placeholder")}
          aria-label={t("picker.search")}
          className="min-h-12 w-full rounded-xl border-2 border-line bg-surface pl-10 pr-10 text-base text-ink outline-none focus:border-leaf"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={t("calc.cancel")}
            className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-ink-soft"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>

      {query.trim() && (
        <div className="rounded-xl border border-line bg-surface p-2" aria-live="polite">
          {results.length === 0 ? (
            <p className="p-2 text-sm text-ink-soft">{catalog.length ? t("picker.noMatch") : t("mandi.loading")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">{results.map((c) => chip(c.key))}</div>
          )}
        </div>
      )}
      {!query.trim() && catalog.length > 0 && (
        <p className="text-sm text-ink-soft">{t("picker.total", { count: catalog.length })}</p>
      )}
    </div>
  );
}
