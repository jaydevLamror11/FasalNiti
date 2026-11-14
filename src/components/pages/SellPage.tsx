"use client";

import React, { useRef, useState } from "react";
import { Handshake, Info, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import Assistant from "@/components/Assistant";
import BuyerFormDialog from "@/components/BuyerFormDialog";
import ConnectDialog from "@/components/ConnectDialog";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import CommodityPicker from "@/components/CommodityPicker";
import Link from "next/link";
import { formatReportDate } from "@/lib/mandiApi";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import { useRankedSale } from "@/lib/sale";
import { saleStore } from "@/lib/saleStore";
import { customBuyersStore } from "@/lib/storage";
import { isLive } from "@/lib/supabase";
import type { BuyerOption, FinancialCalculation } from "@/types";

type Translate = ReturnType<typeof useLanguage>["t"];

function sourceBadge(t: Translate, b?: BuyerOption) {
  if (!b) return null;
  if (b.source === "official") return { text: t("src.official"), cls: "bg-brand text-on-brand" };
  if (b.source === "farmerEntered") return { text: t("calc.yourEntry"), cls: "bg-gold text-[#3a3214]" };
  if (b.source === "mandiReference")
    return {
      text: `${t("src.mandiRef")}${b.referenceDate ? ` · ${formatReportDate(b.referenceDate)}` : ""}`,
      cls: "bg-surface-alt text-ink ring-1 ring-leaf",
    };
  if (b.viaFasalNiti) return { text: t("calc.viaFasalNiti"), cls: "bg-leaf-soft text-ink ring-1 ring-leaf" };
  return { text: t("calc.example"), cls: "bg-surface-alt text-ink-soft ring-1 ring-line" };
}

function quantityAllowed(b: BuyerOption, quantity: number) {
  if (quantity <= 0) return false;
  if (b.minQuantity !== undefined && quantity < b.minQuantity) return false;
  if (b.maxQuantity !== undefined && b.maxQuantity !== null && quantity > b.maxQuantity) return false;
  return true;
}

export default function SellPage() {
  const { t } = useLanguage();
  const { sale, buyers, ranked, quantity, offersStatus } = useRankedSale();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<
    { kind: "add" } | { kind: "edit"; buyer: BuyerOption } | { kind: "connect"; buyer: BuyerOption & { offerId: string } } | null
  >(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const selected = ranked.find((c) => c.buyerId === selectedId) ?? ranked[0];
  const selectedBuyer = selected ? buyers.find((b) => b.id === selected.buyerId) : undefined;

  const select = (id: string) => {
    setSelectedId(id);
    // On phones the detail sits below the list — bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("calc.title")} sub={t("calc.sub")} help={t("calc.howText")} helpLabel={t("help.how")} />

      {!isLive && (
        <p className="flex items-start gap-2 rounded-xl bg-gold-soft p-3 font-semibold text-ink ring-1 ring-line">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden /> {t("demo.banner")}
        </p>
      )}

      {/* Inputs */}
      <Card className="no-print grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <CommodityPicker value={sale.crop} onChange={(key) => saleStore.set({ crop: key })} />
          <Link href="/prices" className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-leaf underline">
            {t("mandi.compare")}: {t("mandi.title")}
          </Link>
        </div>
        <Field label={t("calc.qty")}>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={sale.quantityInput}
            onChange={(e) => saleStore.set({ quantityInput: e.target.value })}
            className={`${inputStyles} text-lg font-bold`}
          />
        </Field>
        <Field label={t("calc.cost")} help={t("calc.costHelp")}>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={500}
            value={sale.costInput}
            onChange={(e) => saleStore.set({ costInput: e.target.value })}
            className={`${inputStyles} text-lg font-bold`}
          />
        </Field>
        <Field
          label={`${t("calc.transport")}: ${sale.transportPct === 100 ? t("calc.normal") : `${sale.transportPct}%`}`}
          help={t("calc.transportHelp")}
        >
          <input
            type="range"
            min={50}
            max={180}
            step={5}
            value={sale.transportPct}
            onChange={(e) => saleStore.set({ transportPct: Number(e.target.value) })}
            className="h-12 w-full"
          />
        </Field>
      </Card>

      {/* Master–detail: detail on the left (sticky), ranked list on the right */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="order-1 min-w-0 space-y-3 lg:order-2" aria-labelledby="ranked-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ranked-title" className="text-lg font-bold text-ink">
              {t("calc.ranked")}
            </h2>
            <div className="no-print flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                aria-label={t("calc.print")}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-ink-soft hover:border-leaf hover:text-ink"
              >
                <Printer className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" onClick={() => setDialog({ kind: "add" })} className={`${buttonStyles.primary} min-h-11`}>
                <Plus className="h-5 w-5" aria-hidden /> {t("calc.addBuyer")}
              </button>
            </div>
          </div>

          {offersStatus === "loading" && <p className="rounded-xl bg-surface p-3 text-ink-soft ring-1 ring-line">{t("offers.loading")}</p>}
          {offersStatus === "error" && (
            <p role="alert" className="rounded-xl bg-loss/10 p-3 font-semibold text-loss">
              {t("offers.loadError")}
            </p>
          )}
          {isLive && offersStatus === "ready" && !buyers.some((b) => b.source === "official") && (
            <p className="rounded-xl bg-gold-soft p-3 font-semibold text-ink ring-1 ring-line">{t("offers.noneForCrop")}</p>
          )}

          <ol className="space-y-3">
            {ranked.map((calc, index) => {
              const buyer = buyers.find((b) => b.id === calc.buyerId);
              const badge = sourceBadge(t, buyer);
              const active = selected?.buyerId === calc.buyerId;
              return (
                <li key={calc.buyerId}>
                  <button
                    type="button"
                    onClick={() => select(calc.buyerId)}
                    aria-pressed={active}
                    className={`w-full rounded-2xl border-2 bg-surface p-4 text-left transition-colors ${
                      active ? "border-leaf bg-leaf-soft/40" : "border-line hover:border-leaf/60"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-extrabold ${
                          index === 0 ? "bg-brand text-on-brand" : "bg-surface-alt text-ink ring-1 ring-line"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-bold text-ink">{calc.buyerName}</span>
                        <span className="block text-sm text-ink-soft">
                          {buyer && t(`buyerType.${buyer.buyerType}` as TranslationKey)}
                          {buyer?.location ? ` · ${buyer.location}` : ""}
                        </span>
                        {badge && <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>{badge.text}</span>}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-xs text-ink-soft">{t("common.inHand")}</span>
                        <span className="block text-xl font-extrabold tabular-nums text-ink">{formatRupees(calc.netSaleRealisation)}</span>
                        <span className="block text-xs text-ink-soft tabular-nums">
                          {formatRupees(calc.quotedPrice)} / {t("common.qtl")}
                        </span>
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="text-sm text-ink-soft">{isLive ? t("calc.connectNote") : t("common.exampleNote")}</p>
        </section>

        <aside ref={detailRef} className="order-2 min-w-0 scroll-mt-28 lg:order-1 lg:sticky lg:top-24 lg:self-start" aria-live="polite">
          <Card>
            {selected && selectedBuyer ? (
              <Detail
                calc={selected}
                buyer={selectedBuyer}
                quantity={quantity}
                transportPct={sale.transportPct}
                onConnect={() =>
                  selectedBuyer.offerId && setDialog({ kind: "connect", buyer: { ...selectedBuyer, offerId: selectedBuyer.offerId } })
                }
                onEdit={() => setDialog({ kind: "edit", buyer: selectedBuyer })}
                onRemove={() => customBuyersStore.remove(selectedBuyer.id)}
              />
            ) : (
              <p className="py-10 text-center text-ink-soft">{t("summary.empty")}</p>
            )}
          </Card>
        </aside>
      </div>

      <div className="no-print">
        <Assistant />
      </div>

      {dialog?.kind === "add" && <BuyerFormDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <BuyerFormDialog buyer={dialog.buyer} onClose={() => setDialog(null)} />}
      {dialog?.kind === "connect" && <ConnectDialog buyer={dialog.buyer} quantity={quantity} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Detail({
  calc,
  buyer,
  quantity,
  transportPct,
  onConnect,
  onEdit,
  onRemove,
}: {
  calc: FinancialCalculation;
  buyer: BuyerOption;
  quantity: number;
  transportPct: number;
  onConnect: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const badge = sourceBadge(t, buyer);
  const keptPct = calc.grossRevenue > 0 ? Math.max(0, Math.min(100, Math.round((calc.netSaleRealisation / calc.grossRevenue) * 100))) : 0;
  const costs: { label: TranslationKey; value: number }[] = [
    { label: "calc.freight", value: calc.itemizedCosts.freight },
    { label: "calc.grading", value: calc.itemizedCosts.grading },
    { label: "calc.handling", value: calc.itemizedCosts.handling },
    { label: "calc.storage", value: calc.itemizedCosts.storage },
    { label: "calc.fees", value: calc.itemizedCosts.fees },
    { label: "calc.other", value: calc.itemizedCosts.other + calc.itemizedCosts.spoilage },
  ];
  const canTakeQuantity = quantityAllowed(buyer, quantity);
  const limits =
    buyer.source === "official" && buyer.minQuantity !== undefined
      ? buyer.maxQuantity
        ? t("offers.limits", { min: buyer.minQuantity, max: buyer.maxQuantity })
        : buyer.minQuantity > 0
          ? t("offers.limitsMin", { min: buyer.minQuantity })
          : null
      : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">{buyer.name}</h2>
        <p className="text-ink-soft">
          {t(`buyerType.${buyer.buyerType}` as TranslationKey)}
          {buyer.location ? ` · ${buyer.location}` : ""}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {badge && <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>{badge.text}</span>}
          {limits && <span className="text-sm text-ink-soft">{limits}</span>}
        </div>
      </div>

      {/* 3-metric summary */}
      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-surface-alt p-3">
        <div>
          <dt className="text-xs text-ink-soft sm:text-sm">{t("common.price")}</dt>
          <dd className="font-bold tabular-nums">
            {formatRupees(calc.quotedPrice)}
            <span className="block text-xs font-normal text-ink-soft">{t("common.perQtl")}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-soft sm:text-sm">{t("common.costs")}</dt>
          <dd className="font-bold tabular-nums text-loss">−{formatRupees(calc.totalSaleExpenses)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink sm:text-sm">{t("common.inHand")}</dt>
          <dd className="text-lg font-extrabold tabular-nums text-ink sm:text-xl">{formatRupees(calc.netSaleRealisation)}</dd>
        </div>
      </dl>

      {/* Kept vs cut */}
      <div>
        <div className="flex h-4 overflow-hidden rounded-full bg-loss/25" role="img" aria-label={`${t("detail.kept", { pct: keptPct })}, ${t("detail.cut", { pct: 100 - keptPct })}`}>
          <div className="h-full bg-leaf" style={{ width: `${keptPct}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-sm font-semibold">
          <span className="text-leaf">{t("detail.kept", { pct: keptPct })}</span>
          <span className="text-loss">{t("detail.cut", { pct: 100 - keptPct })}</span>
        </div>
      </div>

      {/* Itemized costs and profit */}
      <dl className="space-y-1.5">
        <div className="flex justify-between gap-3 font-semibold">
          <dt>
            {t("calc.gross")} ({calc.quantityQuintals} × {formatRupees(calc.quotedPrice)})
          </dt>
          <dd className="tabular-nums">{formatRupees(calc.grossRevenue)}</dd>
        </div>
        {costs.map((c) => (
          <div key={c.label} className="flex justify-between gap-3 text-ink-soft">
            <dt>{t(c.label)}</dt>
            <dd className="tabular-nums text-loss">−{formatRupees(c.value)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 border-t border-line pt-2 font-bold">
          <dt>{t("calc.totalCosts")}</dt>
          <dd className="tabular-nums text-loss">−{formatRupees(calc.totalSaleExpenses)}</dd>
        </div>
        <div className="flex justify-between gap-3 font-bold">
          <dt>{t("common.inHand")}</dt>
          <dd className="tabular-nums">{formatRupees(calc.netSaleRealisation)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-ink-soft">
          <dt>{t("calc.growCost")}</dt>
          <dd className="tabular-nums">−{formatRupees(calc.cultivationCost)}</dd>
        </div>
        <div className="flex justify-between gap-3 rounded-xl bg-leaf-soft p-3 text-lg font-extrabold">
          <dt>{t("calc.profit")}</dt>
          <dd className="tabular-nums">{formatRupees(calc.netProfit)}</dd>
        </div>
      </dl>

      {/* Where every number comes from */}
      <div className="rounded-xl border border-line p-3 text-sm">
        <p className="mb-1 font-bold text-ink">{t("detail.assumptions")}</p>
        <ul className="list-disc space-y-1 pl-5 text-ink-soft">
          <li>
            {buyer.source === "official"
              ? t("assume.priceOfficial")
              : buyer.source === "mandiReference"
                ? t("assume.priceMandi", { market: buyer.name, date: formatReportDate(buyer.referenceDate ?? null) })
                : buyer.source === "example"
                  ? t("assume.priceExample")
                  : t("assume.priceCustom")}
          </li>
          <li>
            {buyer.source === "official"
              ? t("assume.costsOfficial")
              : buyer.source === "example"
                ? t("assume.costsExample")
                : t("assume.costsYou")}
          </li>
          {transportPct !== 100 && <li>{t("assume.transport", { pct: transportPct })}</li>}
          <li>{t("assume.notProfit")}</li>
        </ul>
      </div>

      {/* Actions depend on where the buyer came from */}
      <div className="no-print space-y-2">
        {buyer.source === "official" && (
          <>
            <button type="button" onClick={onConnect} disabled={!canTakeQuantity} className={`${buttonStyles.primary} w-full disabled:opacity-50`}>
              <Handshake className="h-5 w-5" aria-hidden /> {t("calc.connect")}
            </button>
            {!canTakeQuantity && <p className="text-sm font-semibold text-loss">{t("connect.outOfRange")}</p>}
          </>
        )}
        {buyer.source === "example" && <p className="rounded-xl bg-surface-alt p-3 text-sm text-ink-soft">{t("detail.demoNote")}</p>}
        {(buyer.source === "farmerEntered" || buyer.source === "mandiReference") && (
          <>
            <p className="rounded-xl bg-surface-alt p-3 text-sm text-ink-soft">
              {buyer.source === "mandiReference" ? t("mandi.referenceNote") : t("detail.customNote")}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={onEdit} className={`${buttonStyles.secondary} min-h-11 flex-1`}>
                <Pencil className="h-4 w-4" aria-hidden /> {t("offers.edit")}
              </button>
              <button type="button" onClick={onRemove} className={`${buttonStyles.secondary} min-h-11 flex-1 hover:text-loss`}>
                <Trash2 className="h-4 w-4" aria-hidden /> {t("calc.remove")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
