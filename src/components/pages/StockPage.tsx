"use client";

import React, { useState } from "react";
import { Boxes, Plus, Trash2 } from "lucide-react";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import CommodityPicker from "@/components/CommodityPicker";
import { useCommodityLabel, type CommodityKey } from "@/lib/commodity";
import { formatRupees } from "@/lib/i18n";
import { monthsBetween, useToday } from "@/lib/localList";
import { formatReportDate, useReferencePrices } from "@/lib/mandiApi";
import { myStock, type StockLot } from "@/lib/produce";
import { toNumber } from "@/lib/saleStore";

/** Value and costs of a stored lot. `price` is the latest government mandi price, or null if unavailable. */
function lotNumbers(lot: StockLot, today: string | null, price: number | null) {
  const months = today ? monthsBetween(lot.dateIn, today) : 0;
  const rent = Math.round(lot.quantity * lot.rentPerQtlMonth * months);
  const interest = Math.round((lot.loanTaken * lot.interestPctYear * months) / 1200);
  if (price === null) return { months, value: null, rent, interest, net: null };
  const value = Math.round(lot.quantity * price);
  return { months, value, rent, interest, net: value - rent - interest - lot.loanTaken };
}

export default function StockPage() {
  const { t } = useLanguage();
  const today = useToday();
  const lots = myStock.useList();
  const labelOf = useCommodityLabel();
  const prices = useReferencePrices(lots.map((l) => l.crop));
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    crop: "wheat" as CommodityKey,
    quantity: "",
    warehouse: "",
    dateIn: "",
    receiptNo: "",
    rent: "9",
    loanTaken: "",
    interest: "12",
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    myStock.add({
      id: `lot-${Date.now()}`,
      crop: form.crop,
      quantity: toNumber(form.quantity),
      warehouse: form.warehouse.trim(),
      dateIn: form.dateIn,
      receiptNo: form.receiptNo.trim(),
      rentPerQtlMonth: toNumber(form.rent),
      loanTaken: toNumber(form.loanTaken),
      interestPctYear: toNumber(form.interest),
    });
    setForm((f) => ({ ...f, quantity: "", receiptNo: "", loanTaken: "" }));
    setAdding(false);
  };

  const numbers = lots.map((lot) => lotNumbers(lot, today, prices[lot.crop]?.price ?? null));
  const priced = numbers.filter((n) => n.net !== null);
  // Only show a total when every lot has a real price — a partial total would mislead.
  const totals = priced.length === lots.length ? priced.reduce((sum, n) => sum + (n.net ?? 0), 0) : null;

  return (
    <div className="space-y-6">
      <PageHeader title={t("stock.title")} sub={t("stock.sub")} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        {lots.length > 0 && totals !== null ? (
          <Card className="flex items-center gap-4 p-4 sm:p-4">
            <Boxes className="h-7 w-7 text-leaf" aria-hidden />
            <div>
              <p className="text-sm text-ink-soft">{t("stock.total")}</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatRupees(totals)}</p>
            </div>
          </Card>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => setAdding((a) => !a)} className={buttonStyles.primary} aria-expanded={adding}>
          <Plus className="h-5 w-5" aria-hidden /> {t("stock.add")}
        </button>
      </div>

      {adding && (
        <Card>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2 lg:col-span-4">
                <CommodityPicker value={form.crop} onChange={(key) => setForm({ ...form, crop: key })} />
              </div>
              <Field label={t("calc.qty")}>
                <input required type="number" inputMode="decimal" min={0.01} step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("stock.warehouse")}>
                <input required value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("stock.dateIn")}>
                <input required type="date" value={form.dateIn} max={today ?? undefined} onChange={(e) => setForm({ ...form, dateIn: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("stock.receipt")}>
                <input value={form.receiptNo} onChange={(e) => setForm({ ...form, receiptNo: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("hold.rent")}>
                <input type="number" inputMode="decimal" min={0} value={form.rent} onChange={(e) => setForm({ ...form, rent: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("stock.loanTaken")}>
                <input type="number" inputMode="numeric" min={0} placeholder="0" value={form.loanTaken} onChange={(e) => setForm({ ...form, loanTaken: e.target.value })} className={inputStyles} />
              </Field>
              <Field label={t("hold.interest")}>
                <input type="number" inputMode="decimal" min={0} value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} className={inputStyles} />
              </Field>
            </div>
            <div className="flex gap-2">
              <button type="submit" className={buttonStyles.primary}>
                {t("common.save")}
              </button>
              <button type="button" onClick={() => setAdding(false)} className={buttonStyles.secondary}>
                {t("calc.cancel")}
              </button>
            </div>
          </form>
        </Card>
      )}

      {lots.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-ink-soft">{t("stock.empty")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {lots.map((lot, i) => {
            const n = numbers[i];
            const ref = prices[lot.crop];
            return (
              <li key={lot.id}>
                <Card className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-extrabold text-ink">
                        {labelOf(lot.crop)} · {lot.quantity} {t("common.qtl")}
                      </p>
                      <p className="text-sm text-ink-soft">
                        {lot.warehouse}
                        {lot.receiptNo ? ` · ${lot.receiptNo}` : ""} · {t("stock.storedFor", { months: n.months })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => myStock.remove(lot.id)}
                      aria-label={t("common.delete")}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt hover:text-loss"
                    >
                      <Trash2 className="h-5 w-5" aria-hidden />
                    </button>
                  </div>
                  <dl className="space-y-1.5">
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-soft">{t("stock.valueToday")}</dt>
                      <dd className="font-semibold tabular-nums">{n.value !== null ? formatRupees(n.value) : "—"}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-soft">{t("stock.rentSoFar")}</dt>
                      <dd className="tabular-nums text-loss">−{formatRupees(n.rent)}</dd>
                    </div>
                    {lot.loanTaken > 0 && (
                      <>
                        <div className="flex justify-between gap-3">
                          <dt className="text-ink-soft">{t("stock.loanTaken")}</dt>
                          <dd className="tabular-nums text-loss">−{formatRupees(lot.loanTaken)}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-ink-soft">{t("stock.interestSoFar")}</dt>
                          <dd className="tabular-nums text-loss">−{formatRupees(n.interest)}</dd>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between gap-3 rounded-xl bg-leaf-soft p-3 font-extrabold">
                      <dt>{t("stock.netToday")}</dt>
                      <dd className="tabular-nums">{n.net !== null ? formatRupees(n.net) : "—"}</dd>
                    </div>
                  </dl>
                  <p className="text-xs text-ink-soft">
                    {ref?.loading
                      ? t("mandi.loading")
                      : ref?.price != null
                        ? t("mandi.refPrice", { price: formatRupees(ref.price), date: formatReportDate(ref.date) })
                        : t("mandi.noRefPrice")}
                  </p>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm text-ink-soft">
        {t("stock.note")} {t("common.estimateNote")}
      </p>
    </div>
  );
}
