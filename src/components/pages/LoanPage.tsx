"use client";

import React, { useState } from "react";
import { Info, Landmark } from "lucide-react";
import MailtoForm from "@/components/MailtoForm";
import { Card, Field, PageHeader, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import CommodityPicker from "@/components/CommodityPicker";
import { commodityLabelEn } from "@/lib/commodity";
import { formatRupees } from "@/lib/i18n";
import { formatReportDate, useReferencePrice } from "@/lib/mandiApi";
import { estimateLoan } from "@/lib/quality";
import { saleStore, toNumber, useSale } from "@/lib/saleStore";

export default function LoanPage() {
  const { t } = useLanguage();
  const sale = useSale();
  const crop = sale.crop;
  const [priceInput, setPriceInput] = useState<Record<string, string>>({});
  const [ltv, setLtv] = useState(70);
  const [interest, setInterest] = useState("12");
  const [months, setMonths] = useState("6");

  const quantity = toNumber(sale.quantityInput);
  const ref = useReferencePrice(crop);
  const price = priceInput[crop] ?? (ref.price !== null ? String(ref.price) : "");
  const value = Math.round(quantity * toNumber(price));
  const est = estimateLoan(value, ltv, toNumber(interest), toNumber(months));

  return (
    <div className="space-y-6">
      <PageHeader title={t("loan.title")} sub={t("loan.sub")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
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
              <input type="number" inputMode="numeric" min={0} value={price} onChange={(e) => setPriceInput((p) => ({ ...p, [crop]: e.target.value }))} className={`${inputStyles} font-bold`} />
            </Field>
            <Field label={`${t("loan.ltv")}: ${ltv}%`}>
              <input type="range" min={40} max={80} step={5} value={ltv} onChange={(e) => setLtv(Number(e.target.value))} className="h-12 w-full" />
            </Field>
            <Field label={t("hold.interest")}>
              <input type="number" inputMode="decimal" min={0} value={interest} onChange={(e) => setInterest(e.target.value)} className={inputStyles} />
            </Field>
            <Field label={t("hold.months")}>
              <input type="number" inputMode="numeric" min={1} max={24} value={months} onChange={(e) => setMonths(e.target.value)} className={inputStyles} />
            </Field>
          </Card>

          <Card>
            <h2 className="mb-4 text-lg font-bold text-ink">{t("loan.apply")}</h2>
            <MailtoForm
              subject="FasalNiti: loan request on stored crop"
              extra={[
                `Crop: ${commodityLabelEn(crop)}, ${quantity} quintals`,
                `Crop value (at ${formatRupees(toNumber(price))}/qtl): ${formatRupees(value)}`,
                `Loan asked: ${formatRupees(est.loan)} (${ltv}% of value) for ${toNumber(months)} months`,
              ]}
              fields={[
                { name: "name", label: "form.name", required: true },
                { name: "phone", label: "form.phone", type: "tel", required: true },
                { name: "warehouse", label: "stock.warehouse" },
                { name: "receipt", label: "stock.receipt" },
                { name: "city", label: "form.city" },
              ]}
            />
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Landmark className="h-5 w-5 text-leaf" aria-hidden /> {t("loan.max")}
            </h2>
            <p className="text-3xl font-extrabold tabular-nums">{formatRupees(est.loan)}</p>
            <dl className="space-y-2">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">{t("loan.value")}</dt>
                <dd className="font-semibold tabular-nums">{formatRupees(value)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">{t("loan.interestFor", { months: toNumber(months) })}</dt>
                <dd className="font-semibold tabular-nums text-loss">{formatRupees(est.interest)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-2 font-bold">
                <dt>{t("loan.repay")}</dt>
                <dd className="tabular-nums">{formatRupees(est.repay)}</dd>
              </div>
            </dl>
            <p className="flex items-start gap-2 rounded-xl bg-gold-soft p-3 text-sm font-semibold text-ink ring-1 ring-line">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden /> {t("loan.disclaimer")}
            </p>
            <p className="text-sm text-ink-soft">{t("common.estimateNote")}</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
