"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CORE_CROPS, isCropKey, type CropKey } from "@/lib/commodity";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import { formatReportDate, useReferencePrice } from "@/lib/mandiApi";
import { QUALITY_LIMITS, QUALITY_PARAMS, checkQuality, type QualityParam } from "@/lib/quality";
import { saleStore, toNumber, useSale } from "@/lib/saleStore";

const PARAM_LABEL: Record<QualityParam, TranslationKey> = {
  moisture: "quality.moisture",
  foreign: "quality.foreign",
  damaged: "quality.damaged",
  broken: "quality.broken",
};

export default function QualityPage() {
  const { t } = useLanguage();
  const sale = useSale();
  // Buyer quality limits are known for FasalNiti's core crops only.
  const crop: CropKey = isCropKey(sale.crop) ? sale.crop : "wheat";
  const limits = QUALITY_LIMITS[crop];
  // Readings start at the limit for the crop; the farmer types their own.
  const [readings, setReadings] = useState<Record<string, string>>({});
  const [priceInput, setPriceInput] = useState<string>("");

  const values = Object.fromEntries(
    QUALITY_PARAMS.map((p) => [p, readings[`${crop}:${p}`] === undefined ? limits[p] : toNumber(readings[`${crop}:${p}`])])
  ) as Record<QualityParam, number>;
  const result = checkQuality(crop, values);

  const quantity = toNumber(sale.quantityInput);
  const ref = useReferencePrice(crop);
  const price = priceInput === "" ? (ref.price ?? 0) : toNumber(priceInput);
  const valueCut = Math.round((quantity * price * result.weightCutPct) / 100);

  const verdict =
    result.grade === "A"
      ? { icon: CheckCircle2, text: t("quality.gradeA"), cls: "bg-leaf-soft text-ink", iconCls: "text-leaf" }
      : result.grade === "B"
        ? { icon: AlertTriangle, text: t("quality.gradeB"), cls: "bg-gold-soft text-ink", iconCls: "text-[#9a6b00]" }
        : { icon: XCircle, text: t("quality.gradeC"), cls: "bg-loss/10 text-ink", iconCls: "text-loss" };

  return (
    <div className="space-y-6">
      <PageHeader title={t("quality.title")} sub={t("quality.sub")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("calc.crop")}>
              <select value={crop} onChange={(e) => saleStore.set({ crop: e.target.value as CropKey })} className={inputStyles}>
                {CORE_CROPS.map((c) => (
                  <option key={c} value={c}>
                    {t(`crop.${c}` as TranslationKey)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("calc.qty")}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={sale.quantityInput}
                onChange={(e) => saleStore.set({ quantityInput: e.target.value })}
                className={inputStyles}
              />
            </Field>
            <Field label={t("quality.price")}>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={priceInput === "" ? (ref.price !== null ? String(ref.price) : "") : priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className={inputStyles}
              />
            </Field>
          </div>
          <p className="text-sm font-semibold text-ink-soft">
            {ref.loading
              ? t("mandi.loading")
              : ref.price !== null
                ? t("mandi.refPrice", { price: formatRupees(ref.price), date: formatReportDate(ref.date) })
                : t("mandi.noRefPrice")}
          </p>
          <p className="text-sm text-ink-soft">{t("quality.coreOnly")}</p>

          <ul className="space-y-3">
            {QUALITY_PARAMS.map((p) => {
              const over = result.excess[p] > 0;
              return (
                <li key={p} className="grid items-center gap-3 rounded-xl border border-line p-3 sm:grid-cols-[1fr_8rem_10rem]">
                  <label htmlFor={`q-${p}`} className="font-semibold text-ink">
                    {t(PARAM_LABEL[p])}
                    <span className="block text-sm font-normal text-ink-soft">{t("quality.limit", { limit: limits[p] })}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`q-${p}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step={0.1}
                      value={readings[`${crop}:${p}`] ?? String(limits[p])}
                      onChange={(e) => setReadings((r) => ({ ...r, [`${crop}:${p}`]: e.target.value }))}
                      className={`${inputStyles} text-lg font-bold`}
                    />
                    <span className="font-semibold text-ink-soft">%</span>
                  </div>
                  <span className={`text-sm font-bold ${over ? "text-loss" : "text-leaf"}`}>
                    {over ? t("quality.over", { pct: result.excess[p] }) : t("quality.ok")}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-ink-soft">{t("quality.tip")}</p>
        </Card>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-4">
            <div className={`flex items-start gap-3 rounded-xl p-4 ${verdict.cls}`}>
              <verdict.icon className={`mt-0.5 h-6 w-6 shrink-0 ${verdict.iconCls}`} aria-hidden />
              <div>
                <p className="text-sm font-bold">{t(`grade.${result.grade}` as TranslationKey)}</p>
                <p className="font-semibold">{verdict.text}</p>
              </div>
            </div>
            <dl className="space-y-2">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">{t("quality.weightCut")}</dt>
                <dd className="font-bold tabular-nums">{result.weightCutPct}%</dd>
              </div>
              <div className="flex items-end justify-between gap-3 border-t border-line pt-3">
                <dt className="font-bold text-ink">{t("quality.valueCut")}</dt>
                <dd className="text-2xl font-extrabold tabular-nums text-loss">−{formatRupees(valueCut)}</dd>
              </div>
            </dl>
            <Link href="/app/list" className={`${buttonStyles.primary} w-full`}>
              {t("side.listProduce")} <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
            <p className="text-sm text-ink-soft">{t("quality.note")}</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
