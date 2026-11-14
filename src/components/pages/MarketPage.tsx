"use client";

import React, { useMemo, useState } from "react";
import { Info, Send } from "lucide-react";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL, CROPS, type Crop } from "@/lib/data";
import { formatRupees, translate, type TranslationKey } from "@/lib/i18n";
import { EXAMPLE_LISTINGS, type ProduceListing } from "@/lib/produce";

/** Buyers browse produce for sale (example listings until the backend is connected). */
export default function MarketPage() {
  const { t } = useLanguage();
  const [crop, setCrop] = useState<Crop | "all">("all");
  const [state, setState] = useState<string>("all");
  const [minQty, setMinQty] = useState("");

  const states = useMemo(() => Array.from(new Set(EXAMPLE_LISTINGS.map((l) => l.state))).sort(), []);
  const results = EXAMPLE_LISTINGS.filter(
    (l) =>
      (crop === "all" || l.crop === crop) &&
      (state === "all" || l.state === state) &&
      l.quantity >= (Number(minQty) || 0)
  );

  const offerHref = (l: ProduceListing) => {
    const cropName = translate("en", `crop.${l.crop}` as TranslationKey);
    const subject = `FasalNiti: offer for ${l.quantity} qtl ${cropName} (${l.id})`;
    const body = [
      "I want to make an offer for this lot.",
      "",
      `Lot: ${l.id}`,
      `Crop: ${cropName}`,
      `Quantity: ${l.quantity} quintals`,
      `Place: ${l.village}, ${l.district}, ${l.state}`,
      `Asking price: ${formatRupees(l.expectedPrice)} per quintal`,
      "",
      "My offer price (₹ per quintal):",
      "Company name:",
      "Phone number:",
    ].join("\n");
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("market.title")} sub={t("market.sub")} />

      <Card className="grid gap-4 sm:grid-cols-3">
        <Field label={t("calc.crop")}>
          <select value={crop} onChange={(e) => setCrop(e.target.value as Crop | "all")} className={inputStyles}>
            <option value="all">{t("common.allCrops")}</option>
            {CROPS.map((c) => (
              <option key={c} value={c}>
                {t(`crop.${c}` as TranslationKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("common.state")}>
          <select value={state} onChange={(e) => setState(e.target.value)} className={inputStyles}>
            <option value="all">{t("common.allStates")}</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("market.minQty")}>
          <input type="number" inputMode="numeric" min={0} value={minQty} onChange={(e) => setMinQty(e.target.value)} className={inputStyles} />
        </Field>
      </Card>

      {results.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-ink-soft">{t("market.noMatch")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {results.map((l) => (
            <li key={l.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xl font-extrabold text-ink">
                      {t(`crop.${l.crop}` as TranslationKey)} · {l.quantity} {t("common.qtl")}
                    </p>
                    <p className="text-ink-soft">{[l.village, l.district, l.state].join(", ")}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-alt px-2.5 py-0.5 text-xs font-bold text-ink-soft ring-1 ring-line">
                    {t("calc.example")}
                  </span>
                </div>
                <dl className="grid grid-cols-3 gap-2 rounded-xl bg-surface-alt p-3 text-sm">
                  <div>
                    <dt className="text-ink-soft">{t("market.askingPrice")}</dt>
                    <dd className="font-bold tabular-nums">{formatRupees(l.expectedPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-soft">{t("list.grade")}</dt>
                    <dd className="font-bold">{t(`grade.${l.grade}` as TranslationKey)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-soft">{t("market.seller")}</dt>
                    <dd className="font-bold">{l.sellerType === "fpo" ? t("buyerType.fpo") : t("form.roleFarmer")}</dd>
                  </div>
                </dl>
                <a href={offerHref(l)} className={`${buttonStyles.primary} mt-auto`}>
                  <Send className="h-5 w-5" aria-hidden /> {t("market.makeOffer")}
                </a>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm text-ink-soft">{t("market.offerNote")}</p>
      <p className="flex items-start gap-2 text-sm text-ink-soft">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {t("common.exampleData")}
      </p>
    </div>
  );
}
