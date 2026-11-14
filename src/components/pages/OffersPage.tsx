"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import BuyerFormDialog from "@/components/BuyerFormDialog";
import { Card, PageHeader, buttonStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import { customBuyersStore, useCustomBuyers } from "@/lib/storage";
import { useCommodityLabel } from "@/lib/commodity";
import { formatReportDate } from "@/lib/mandiApi";
import type { BuyerOption } from "@/types";

const totalCosts = (b: BuyerOption) =>
  b.freightCost + b.gradingCost + b.handlingCost + b.storageCost + b.marketFee + b.otherDeductions + b.spoilageRiskAllowance;

/** The farmer's own buyers (comparison only, kept on this device). */
export default function OffersPage() {
  const { t } = useLanguage();
  const buyers = useCustomBuyers();
  const labelOf = useCommodityLabel();
  // undefined = closed, null = adding, BuyerOption = editing
  const [editing, setEditing] = useState<BuyerOption | null | undefined>(undefined);

  const handleClear = () => {
    if (window.confirm(t("offers.clearConfirm"))) customBuyersStore.clear();
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("offers.title")} sub={t("offers.sub")} />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-ink-soft">{t("offers.count", { count: buyers.length })}</p>
          <div className="flex flex-wrap gap-2">
            {buyers.length > 0 && (
              <button type="button" onClick={handleClear} className={`${buttonStyles.secondary} min-h-11 hover:text-loss`}>
                <Trash2 className="h-4 w-4" aria-hidden /> {t("offers.clear")}
              </button>
            )}
            <button type="button" onClick={() => setEditing(null)} className={`${buttonStyles.primary} min-h-11`}>
              <Plus className="h-5 w-5" aria-hidden /> {t("calc.addBuyer")}
            </button>
          </div>
        </div>

        {buyers.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-ink-soft">{t("offers.empty")}</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {buyers.map((b) => (
              <li key={b.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-lg font-bold text-ink">{b.name}</p>
                  <p className="text-sm text-ink-soft">
                    {b.commodity ? `${labelOf(b.commodity)} · ` : ""}
                    {t(`buyerType.${b.buyerType}` as TranslationKey)}
                    {b.location ? ` · ${b.location}` : ""}
                  </p>
                  {b.source === "mandiReference" && (
                    <span className="mt-1 inline-block rounded-full bg-surface-alt px-2.5 py-0.5 text-xs font-bold text-ink ring-1 ring-leaf">
                      {t("src.mandiRef")}
                      {b.referenceDate ? ` · ${formatReportDate(b.referenceDate)}` : ""}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <dl className="flex gap-4 text-right">
                    <div>
                      <dt className="text-xs text-ink-soft">{t("common.price")}</dt>
                      <dd className="font-bold tabular-nums">
                        {formatRupees(b.quotedPricePerQuintal)}
                        <span className="text-xs font-normal text-ink-soft"> / {t("common.qtl")}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-soft">{t("calc.totalCosts")}</dt>
                      <dd className="font-bold tabular-nums text-loss">−{formatRupees(totalCosts(b))}</dd>
                    </div>
                  </dl>
                  <div className="ml-auto flex gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(b)}
                      aria-label={`${t("offers.edit")}: ${b.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt hover:text-ink"
                    >
                      <Pencil className="h-5 w-5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => customBuyersStore.remove(b.id)}
                      aria-label={`${t("calc.remove")}: ${b.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt hover:text-loss"
                    >
                      <Trash2 className="h-5 w-5" aria-hidden />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-ink-soft">{t("detail.customNote")}</p>
      </Card>

      {editing !== undefined && <BuyerFormDialog buyer={editing ?? undefined} onClose={() => setEditing(undefined)} />}
    </div>
  );
}
