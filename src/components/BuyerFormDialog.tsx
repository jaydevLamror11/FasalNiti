"use client";

import React, { useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { Field, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { BUYER_TYPES } from "@/lib/data";
import type { TranslationKey } from "@/lib/i18n";
import { customBuyersStore } from "@/lib/storage";
import { toNumber, useSale } from "@/lib/saleStore";
import type { BuyerOption, BuyerType } from "@/types";

const COST_FIELDS = [
  { key: "freightCost", label: "calc.freight" },
  { key: "gradingCost", label: "calc.grading" },
  { key: "handlingCost", label: "calc.handling" },
  { key: "storageCost", label: "calc.storage" },
  { key: "marketFee", label: "calc.fees" },
  { key: "otherDeductions", label: "calc.other" },
] as const;

type FormState = {
  name: string;
  buyerType: BuyerType;
  location: string;
  distanceKm: string;
  quotedPricePerQuintal: string;
} & Record<(typeof COST_FIELDS)[number]["key"], string>;

function toForm(b?: Partial<BuyerOption>): FormState {
  const s = (n?: number) => (n ? String(n) : "");
  return {
    name: b?.name ?? "",
    buyerType: b?.buyerType ?? "processor",
    location: b?.location ?? "",
    distanceKm: s(b?.distanceKm),
    quotedPricePerQuintal: s(b?.quotedPricePerQuintal),
    freightCost: s(b?.freightCost),
    gradingCost: s(b?.gradingCost),
    handlingCost: s(b?.handlingCost),
    storageCost: s(b?.storageCost),
    marketFee: s(b?.marketFee),
    otherDeductions: s(b?.otherDeductions),
  };
}

/**
 * Add a new buyer, or edit an existing one when `buyer` is given.
 * Render it only while open (`{open && <BuyerFormDialog …/>}`) so the form starts fresh each time.
 */
export default function BuyerFormDialog({
  buyer,
  preset,
  onClose,
  onSaved,
}: {
  /** Existing entry to edit. */
  buyer?: BuyerOption;
  /** Pre-filled values for a NEW entry, e.g. a government mandi price the farmer wants to compare. */
  preset?: Partial<BuyerOption>;
  onClose: () => void;
  /** Called with the saved entry's name after a successful save. */
  onSaved?: (name: string) => void;
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState<FormState>(() => toForm(buyer ?? preset));
  const isMandiRef = (buyer ?? preset)?.source === "mandiReference";
  const sale = useSale();
  const editing = Boolean(buyer);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = {
      name: form.name.trim(),
      buyerType: form.buyerType,
      location: form.location.trim(),
      distanceKm: toNumber(form.distanceKm),
      quotedPricePerQuintal: toNumber(form.quotedPricePerQuintal),
      freightCost: toNumber(form.freightCost),
      gradingCost: toNumber(form.gradingCost),
      handlingCost: toNumber(form.handlingCost),
      storageCost: toNumber(form.storageCost),
      marketFee: toNumber(form.marketFee),
      otherDeductions: toNumber(form.otherDeductions),
    };
    if (buyer) {
      customBuyersStore.update({ ...buyer, ...values });
    } else {
      customBuyersStore.add({
        id: `buyer-${Date.now()}`,
        ...values,
        spoilageRiskAllowance: 0,
        // Belongs to the crop being compared, so it never mixes into another crop's ranking.
        commodity: preset?.commodity ?? sale.crop,
        source: preset?.source === "mandiReference" ? "mandiReference" : "farmerEntered",
        referenceDate: preset?.referenceDate,
        referencePriceType: preset?.referencePriceType,
      });
    }
    onSaved?.(values.name);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buyer-form-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[92dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="buyer-form-title" className="text-2xl font-extrabold text-ink">
              {editing ? t("offers.editTitle") : t("calc.addBuyer")}
            </h2>
            <p className="text-ink-soft">{isMandiRef ? t("mandi.compareHelp") : t("calc.addBuyerSub")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("calc.cancel")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <Field label={t("calc.buyerName")}>
          <input
            required
            autoFocus
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputStyles}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("calc.buyerType")}>
            <select
              value={form.buyerType}
              onChange={(e) => setForm({ ...form, buyerType: e.target.value as BuyerType })}
              className={inputStyles}
            >
              {BUYER_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`buyerType.${type}` as TranslationKey)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("calc.location")}>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputStyles} />
          </Field>
          <Field label={`${t("common.price")} (₹ / ${t("common.qtl")})`}>
            <input
              required
              type="number"
              inputMode="numeric"
              min={1}
              value={form.quotedPricePerQuintal}
              onChange={(e) => setForm({ ...form, quotedPricePerQuintal: e.target.value })}
              className={`${inputStyles} font-bold`}
            />
          </Field>
          <Field label={t("calc.distance")}>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={form.distanceKm}
              onChange={(e) => setForm({ ...form, distanceKm: e.target.value })}
              className={inputStyles}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {COST_FIELDS.map((f) => (
            <Field key={f.key} label={`${t(f.label)} (₹)`}>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="0"
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                className={inputStyles}
              />
            </Field>
          ))}
        </div>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            {t("calc.cancel")}
          </button>
          <button type="submit" className={buttonStyles.primary}>
            {editing ? <Save className="h-5 w-5" aria-hidden /> : <Plus className="h-5 w-5" aria-hidden />}
            {editing ? t("offers.saveChanges") : t("calc.save")}
          </button>
        </div>
      </form>
    </div>
  );
}
