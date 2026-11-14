"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Scale } from "lucide-react";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import CommodityPicker from "@/components/CommodityPicker";
import { formatRupees } from "@/lib/i18n";
import { formatReportDate, useReferencePrice } from "@/lib/mandiApi";
import { compareHold } from "@/lib/quality";
import { saleStore, toNumber, useSale } from "@/lib/saleStore";

export default function HoldPage() {
  const { t } = useLanguage();
  const sale = useSale();
  const crop = sale.crop;
  // Price fields default to today's average mandi price for the crop until the farmer types.
  const [priceNowInput, setPriceNowInput] = useState<Record<string, string>>({});
  const [priceLaterInput, setPriceLaterInput] = useState<Record<string, string>>({});
  const [months, setMonths] = useState("3");
  const [rent, setRent] = useState("9");
  const [useLoan, setUseLoan] = useState(false);
  const [loanPct, setLoanPct] = useState("70");
  const [interest, setInterest] = useState("12");

  // "Price today" starts from the latest government mandi price; the future price is the
  // farmer's own expectation — FasalNiti never forecasts it.
  const ref = useReferencePrice(crop);
  const priceNow = priceNowInput[crop] ?? (ref.price !== null ? String(ref.price) : "");
  const priceLater = priceLaterInput[crop] ?? "";
  const ready = toNumber(priceNow) > 0 && toNumber(priceLater) > 0;

  const r = compareHold({
    quantity: toNumber(sale.quantityInput),
    priceNow: toNumber(priceNow),
    priceLater: toNumber(priceLater),
    months: toNumber(months),
    rentPerQtlMonth: toNumber(rent),
    loanPct: useLoan ? toNumber(loanPct) : 0,
    interestPctYear: useLoan ? toNumber(interest) : 0,
  });

  const verdict =
    Math.abs(r.difference) < 100
      ? t("hold.same")
      : r.difference > 0
        ? t("hold.betterStore", { amount: formatRupees(r.difference) })
        : t("hold.betterNow", { amount: formatRupees(-r.difference) });

  return (
    <div className="space-y-6">
      <PageHeader title={t("hold.title")} sub={t("hold.sub")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <CommodityPicker value={crop} onChange={(key) => saleStore.set({ crop: key })} />
          </div>
          <p className="text-sm font-semibold text-ink-soft sm:col-span-2">
            {ref.loading
              ? t("mandi.loading")
              : ref.price !== null
                ? t("mandi.refPrice", { price: formatRupees(ref.price), date: formatReportDate(ref.date) })
                : t("mandi.noRefPrice")}
          </p>
          <Field label={t("calc.qty")}>
            <input type="number" inputMode="decimal" min={0} value={sale.quantityInput} onChange={(e) => saleStore.set({ quantityInput: e.target.value })} className={`${inputStyles} font-bold`} />
          </Field>
          <Field label={t("hold.priceNow")}>
            <input type="number" inputMode="numeric" min={0} value={priceNow} onChange={(e) => setPriceNowInput((p) => ({ ...p, [crop]: e.target.value }))} className={`${inputStyles} font-bold`} />
          </Field>
          <Field label={t("hold.priceLater")}>
            <input type="number" inputMode="numeric" min={0} value={priceLater} onChange={(e) => setPriceLaterInput((p) => ({ ...p, [crop]: e.target.value }))} className={`${inputStyles} font-bold`} />
          </Field>
          <Field label={t("hold.months")}>
            <input type="number" inputMode="numeric" min={0} max={24} value={months} onChange={(e) => setMonths(e.target.value)} className={inputStyles} />
          </Field>
          <Field label={t("hold.rent")}>
            <input type="number" inputMode="decimal" min={0} value={rent} onChange={(e) => setRent(e.target.value)} className={inputStyles} />
          </Field>
          <label className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-line p-3 font-semibold text-ink sm:col-span-2">
            <input type="checkbox" checked={useLoan} onChange={(e) => setUseLoan(e.target.checked)} className="h-5 w-5 accent-[var(--leaf)]" />
            {t("hold.useLoan")}
          </label>
          {useLoan && (
            <>
              <Field label={t("hold.loanPct")}>
                <input type="number" inputMode="numeric" min={0} max={90} value={loanPct} onChange={(e) => setLoanPct(e.target.value)} className={inputStyles} />
              </Field>
              <Field label={t("hold.interest")}>
                <input type="number" inputMode="decimal" min={0} value={interest} onChange={(e) => setInterest(e.target.value)} className={inputStyles} />
              </Field>
            </>
          )}
        </Card>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {!ready ? (
            <Card>
              <p className="text-ink-soft">{t("hold.enterPrices")}</p>
            </Card>
          ) : (
          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Scale className="h-5 w-5 text-leaf" aria-hidden /> {verdict}
            </h2>
            <div className={`rounded-xl p-4 ${r.difference <= 0 ? "bg-leaf-soft ring-2 ring-leaf" : "bg-surface-alt"}`}>
              <p className="text-sm text-ink-soft">{t("hold.sellNow")}</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatRupees(r.sellNow)}</p>
            </div>
            <div className={`rounded-xl p-4 ${r.difference > 0 ? "bg-leaf-soft ring-2 ring-leaf" : "bg-surface-alt"}`}>
              <p className="text-sm text-ink-soft">{t("hold.storeSell")}</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatRupees(r.storeAndSell)}</p>
              <dl className="mt-2 space-y-1 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">{t("hold.rentTotal")}</dt>
                  <dd className="tabular-nums text-loss">−{formatRupees(r.rent)}</dd>
                </div>
                {useLoan && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">{t("hold.interestTotal")}</dt>
                    <dd className="tabular-nums text-loss">−{formatRupees(r.interest)}</dd>
                  </div>
                )}
              </dl>
            </div>
            <p className="font-semibold text-ink">{t("hold.breakEven", { price: formatRupees(r.breakEvenPrice) })}</p>
            <div className="grid gap-2">
              <Link href="/storage" className={buttonStyles.primary}>
                {t("side.warehouses")} <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <Link href="/storage/loan" className={buttonStyles.secondary}>
                {t("side.loan")}
              </Link>
            </div>
            <p className="text-sm text-ink-soft">{t("common.estimateNote")}</p>
          </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
