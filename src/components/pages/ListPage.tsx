"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Info, PackagePlus, Trash2 } from "lucide-react";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import CommodityPicker from "@/components/CommodityPicker";
import { useCommodityLabel, type CommodityKey } from "@/lib/commodity";
import { INDIA_STATES } from "@/lib/indiaStates";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import { formatReportDate, useReferencePrice } from "@/lib/mandiApi";
import { myListings, type ProduceListing } from "@/lib/produce";
import { toNumber, useSale } from "@/lib/saleStore";

const GRADES = ["unknown", "A", "B", "C"] as const;

export default function ListPage() {
  const { t } = useLanguage();
  const sale = useSale();
  const listings = myListings.useList();
  const labelOf = useCommodityLabel();
  const [form, setForm] = useState(() => ({
    crop: sale.crop as CommodityKey,
    quantity: sale.quantityInput,
    grade: "unknown" as ProduceListing["grade"],
    village: "",
    district: "",
    state: "",
    expectedPrice: "",
    availableFrom: "",
  }));

  const ref = useReferencePrice(form.crop);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    myListings.add({
      id: `lst-${Date.now()}`,
      crop: form.crop,
      quantity: toNumber(form.quantity),
      grade: form.grade,
      village: form.village.trim(),
      district: form.district.trim(),
      state: form.state,
      expectedPrice: toNumber(form.expectedPrice),
      availableFrom: form.availableFrom,
      sellerType: "farmer",
      source: "mine",
    });
    setForm((f) => ({ ...f, quantity: "", expectedPrice: "", availableFrom: "" }));
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("list.title")} sub={t("list.sub")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <CommodityPicker value={form.crop} onChange={(key) => setForm({ ...form, crop: key })} />
              </div>
              <Field label={t("calc.qty")}>
                <input
                  required
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step="any"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className={`${inputStyles} font-bold`}
                />
              </Field>
              <Field label={t("list.grade")}>
                <select
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value as ProduceListing["grade"] })}
                  className={inputStyles}
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {t(`grade.${g}` as TranslationKey)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={t("list.expectedPrice")}
                help={ref.price !== null ? t("mandi.refPrice", { price: formatRupees(ref.price), date: formatReportDate(ref.date) }) : undefined}
              >
                <input
                  required
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder={ref.price !== null ? String(ref.price) : undefined}
                  value={form.expectedPrice}
                  onChange={(e) => setForm({ ...form, expectedPrice: e.target.value })}
                  className={`${inputStyles} font-bold`}
                />
              </Field>
              <Field label={t("list.village")}>
                <input required value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("list.district")}>
                <input required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("common.state")}>
                <select required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className={inputStyles}>
                  <option value="" disabled>
                    —
                  </option>
                  {INDIA_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("list.availableFrom")}>
                <input
                  type="date"
                  value={form.availableFrom}
                  onChange={(e) => setForm({ ...form, availableFrom: e.target.value })}
                  className={inputStyles}
                />
              </Field>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="submit" className={buttonStyles.primary}>
                <PackagePlus className="h-5 w-5" aria-hidden /> {t("list.add")}
              </button>
              <Link href="/app/quality" className={buttonStyles.secondary}>
                <ClipboardCheck className="h-5 w-5" aria-hidden /> {t("list.checkQuality")}
              </Link>
            </div>
          </form>
        </Card>

        <section className="space-y-3" aria-labelledby="my-listings">
          <h2 id="my-listings" className="text-lg font-bold text-ink">
            {t("list.mine")}
          </h2>
          {listings.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-ink-soft">{t("list.empty")}</p>
          ) : (
            <ul className="space-y-3">
              {listings.map((l) => (
                <li key={l.id}>
                  <Card className="flex items-start justify-between gap-3 p-4 sm:p-4">
                    <div className="min-w-0">
                      <p className="text-lg font-bold text-ink">
                        {labelOf(l.crop)} · {l.quantity} {t("common.qtl")}
                      </p>
                      <p className="text-sm text-ink-soft">
                        {[l.village, l.district, l.state].filter(Boolean).join(", ")}
                      </p>
                      <p className="mt-1 text-sm">
                        <span className="font-semibold">{formatRupees(l.expectedPrice)}</span> / {t("common.qtl")} ·{" "}
                        {t(`grade.${l.grade}` as TranslationKey)} · {l.availableFrom || t("list.readyNow")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => myListings.remove(l.id)}
                      aria-label={t("common.delete")}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt hover:text-loss"
                    >
                      <Trash2 className="h-5 w-5" aria-hidden />
                    </button>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <p className="flex items-start gap-2 rounded-xl bg-gold-soft p-3 text-sm font-semibold text-ink ring-1 ring-line">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden /> {t("list.pendingNote")}
          </p>
        </section>
      </div>
    </div>
  );
}
