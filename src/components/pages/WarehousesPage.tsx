"use client";

import React, { useState } from "react";
import { CheckCircle2, Info, Warehouse as WarehouseIcon, X } from "lucide-react";
import MailtoForm from "@/components/MailtoForm";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CROPS, type Crop } from "@/lib/data";
import type { TranslationKey } from "@/lib/i18n";
import { WAREHOUSES, WAREHOUSE_STATES, type Warehouse } from "@/lib/storageNetwork";

export default function WarehousesPage() {
  const { t } = useLanguage();
  const [state, setState] = useState("all");
  const [crop, setCrop] = useState<Crop | "all">("all");
  const [booking, setBooking] = useState<Warehouse | null>(null);

  const results = WAREHOUSES.filter((w) => (state === "all" || w.state === state) && (crop === "all" || w.crops.includes(crop)));

  return (
    <div className="space-y-6">
      <PageHeader title={t("store.title")} sub={t("store.sub")} />

      <Card className="grid gap-4 sm:grid-cols-2">
        <Field label={t("common.state")}>
          <select value={state} onChange={(e) => setState(e.target.value)} className={inputStyles}>
            <option value="all">{t("common.allStates")}</option>
            {WAREHOUSE_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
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
      </Card>

      {results.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-ink-soft">{t("store.noMatch")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {results.map((w) => (
            <li key={w.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-leaf-soft text-leaf">
                      <WarehouseIcon className="h-6 w-6" aria-hidden />
                    </span>
                    <div>
                      <p className="text-lg font-extrabold text-ink">{w.name}</p>
                      <p className="text-ink-soft">
                        {w.district}, {w.state}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-alt px-2.5 py-0.5 text-xs font-bold text-ink-soft ring-1 ring-line">
                    {t("calc.example")}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-2 rounded-xl bg-surface-alt p-3 text-sm">
                  <div>
                    <dt className="text-ink-soft">{t("store.free")}</dt>
                    <dd className="font-bold tabular-nums">
                      {w.freeQuintals.toLocaleString("en-IN")} {t("common.qtl")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-soft">{t("store.rent")}</dt>
                    <dd className="font-bold">{t("store.rentValue", { rent: w.rentPerQtlMonth })}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-ink-soft">{t("store.takes")}</dt>
                    <dd className="font-semibold">{w.crops.map((c) => t(`crop.${c}` as TranslationKey)).join(", ")}</dd>
                  </div>
                </dl>
                <ul className="flex flex-wrap gap-2">
                  {w.facilities.map((f) => (
                    <li key={f} className="inline-flex items-center gap-1 rounded-full bg-leaf-soft px-2.5 py-1 text-xs font-bold text-ink">
                      <CheckCircle2 className="h-3.5 w-3.5 text-leaf" aria-hidden /> {t(`fac.${f}` as TranslationKey)}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => setBooking(w)} className={`${buttonStyles.primary} mt-auto`}>
                  {t("store.book")}
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-start gap-2 text-sm text-ink-soft">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {t("common.exampleData")}
      </p>

      {booking && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-title"
          onKeyDown={(e) => e.key === "Escape" && setBooking(null)}
          onClick={(e) => e.target === e.currentTarget && setBooking(null)}
        >
          <div className="max-h-[92dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <h2 id="book-title" className="text-xl font-extrabold text-ink">
                {t("store.bookTitle", { name: booking.name })}
              </h2>
              <button
                type="button"
                onClick={() => setBooking(null)}
                aria-label={t("calc.cancel")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <MailtoForm
              subject={`FasalNiti: storage booking at ${booking.name}`}
              extra={[
                `Warehouse: ${booking.name} (${booking.id}), ${booking.district}, ${booking.state}`,
                `Rent shown: ₹${booking.rentPerQtlMonth} per quintal per month`,
              ]}
              fields={[
                { name: "name", label: "form.name", required: true },
                { name: "phone", label: "form.phone", type: "tel", required: true },
                {
                  name: "crop",
                  label: "calc.crop",
                  type: "select",
                  options: booking.crops.map((c) => `crop.${c}` as TranslationKey),
                },
                { name: "qty", label: "calc.qty", type: "number", required: true },
                { name: "months", label: "store.months", type: "number", required: true },
                { name: "from", label: "store.startDate", type: "date" },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}

