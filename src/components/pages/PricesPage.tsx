"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Landmark, RefreshCw, Scale } from "lucide-react";
import BuyerFormDialog from "@/components/BuyerFormDialog";
import CommodityPicker from "@/components/CommodityPicker";
import { Card, Field, PageHeader, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useCommodityLabel } from "@/lib/commodity";
import { formatRupees } from "@/lib/i18n";
import { formatFetchTime, formatReportDate, loadMandiPrices, useMandiPrices, type MandiQuote } from "@/lib/mandiApi";
import { saleStore, toNumber, useSale } from "@/lib/saleStore";
import type { BuyerOption } from "@/types";

export default function PricesPage() {
  const { t } = useLanguage();
  const labelOf = useCommodityLabel();
  const sale = useSale();
  const commodity = sale.crop;
  // Location filters are remembered per commodity (a district for wheat may not report onion).
  const [filters, setFilters] = useState<Record<string, { state?: string; district?: string; variety?: string }>>({});
  const f = filters[commodity] ?? {};
  const setF = (next: { state?: string; district?: string; variety?: string }) => setFilters((all) => ({ ...all, [commodity]: next }));
  const [compare, setCompare] = useState<Partial<BuyerOption> | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const entry = useMandiPrices({ commodity, state: f.state, district: f.district, variety: f.variety });
  const quantity = toNumber(sale.quantityInput);

  const data = entry.status === "ok" ? entry.data : null;
  const summary = data?.summary ?? null;
  const rows = useMemo(() => summary?.rows ?? [], [summary]);
  const latestRows = useMemo(() => rows.filter((r) => r.arrivalDate === summary?.latestDate), [rows, summary?.latestDate]);
  const highest = latestRows.reduce<MandiQuote | null>((best, r) => (!best || r.modalPrice > best.modalPrice ? r : best), null);
  const lowest = latestRows.reduce<MandiQuote | null>((best, r) => (!best || r.modalPrice < best.modalPrice ? r : best), null);

  const openCompare = (r: MandiQuote) =>
    setCompare({
      name: r.market,
      buyerType: "mandi",
      location: `${r.district}, ${r.state}`,
      quotedPricePerQuintal: r.modalPrice,
      source: "mandiReference",
      referenceDate: r.arrivalDate,
      referencePriceType: "modal",
      commodity,
    });

  return (
    <div className="space-y-6">
      <PageHeader title={t("mandi.title")} sub={t("mandi.sub")} />

      {/* Crop, place and quantity */}
      <Card className="space-y-5">
        <CommodityPicker value={commodity} onChange={(key) => saleStore.set({ crop: key })} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t("common.state")}>
            <select
              value={f.state ?? ""}
              onChange={(e) => setF({ state: e.target.value || undefined })}
              className={inputStyles}
              disabled={!summary}
            >
              <option value="">{t("common.allStates")}</option>
              {summary?.options.states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("mandi.district")}>
            <select
              value={f.district ?? ""}
              onChange={(e) => setF({ state: f.state, district: e.target.value || undefined })}
              className={inputStyles}
              disabled={!summary || !f.state}
            >
              <option value="">{t("mandi.allDistricts")}</option>
              {f.state &&
                summary?.options.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={t("mandi.variety")}>
            <select
              value={f.variety ?? ""}
              onChange={(e) => setF({ ...f, variety: e.target.value || undefined })}
              className={inputStyles}
              disabled={!summary}
            >
              <option value="">{t("mandi.allVarieties")}</option>
              {summary?.options.varieties.map((v) => (
                <option key={v} value={v}>
                  {v}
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
              className={`${inputStyles} font-bold`}
            />
          </Field>
        </div>
      </Card>

      {/* Status */}
      {entry.status === "loading" && <p className="rounded-xl bg-surface p-4 text-ink-soft ring-1 ring-line">{t("mandi.loading")}</p>}

      {entry.status === "error" && (
        <Notice tone="loss" icon={AlertTriangle}>
          {entry.reason === "not_configured" ? t("mandi.notConfigured") : t("mandi.unavailable")}
          {entry.reason !== "not_configured" && (
            <RetryButton onClick={() => loadMandiPrices({ commodity, ...f }, true)} label={t("mandi.retry")} />
          )}
        </Notice>
      )}

      {data && data.status === "unavailable" && (
        <Notice tone={data.reason === "no_data" ? "gold" : "loss"} icon={data.reason === "no_data" ? Info : AlertTriangle}>
          {data.reason === "no_data" ? t("mandi.noData") : data.reason === "not_configured" ? t("mandi.notConfigured") : t("mandi.unavailable")}
          {data.reason !== "no_data" && data.reason !== "not_configured" && (
            <RetryButton onClick={() => loadMandiPrices({ commodity, ...f }, true)} label={t("mandi.retry")} />
          )}
        </Notice>
      )}

      {data?.demo && <Notice tone="gold" icon={AlertTriangle}>{t("dash.demoPrices")}</Notice>}
      {data && data.status === "stale" && data.reason && <Notice tone="gold" icon={AlertTriangle}>{t("mandi.stale")}</Notice>}
      {summary?.mixedDates && <Notice tone="gold" icon={Info}>{t("mandi.mixedDates")}</Notice>}

      {summary && rows.length === 0 && <Notice tone="gold" icon={Info}>{t("mandi.noData")}</Notice>}

      {/* Overview of the latest report date */}
      {summary && latestRows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-sm text-ink-soft">{t("prices.high")}</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatRupees(highest!.modalPrice)}</p>
            <p className="text-sm text-ink-soft">{highest!.market}</p>
          </Card>
          <Card>
            <p className="text-sm text-ink-soft">{t("mandi.modal")}</p>
            <p className="text-2xl font-extrabold tabular-nums">{summary.referencePrice !== null ? formatRupees(summary.referencePrice) : "—"}</p>
            <p className="text-sm text-ink-soft">{t("mandi.count", { count: latestRows.length })}</p>
          </Card>
          <Card>
            <p className="text-sm text-ink-soft">{t("prices.low")}</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatRupees(lowest!.modalPrice)}</p>
            <p className="text-sm text-ink-soft">{lowest!.market}</p>
          </Card>
        </div>
      )}

      {added && (
        <p role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-leaf-soft p-3 font-semibold text-ink">
          <CheckCircle2 className="h-5 w-5 text-leaf" aria-hidden /> {t("mandi.added")}: {added}
          <Link href="/app" className="inline-flex items-center gap-1 text-leaf underline">
            {t("mandi.viewComparison")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </p>
      )}

      {/* One row per mandi report */}
      {rows.length > 0 && data && (
        <section className="space-y-3" aria-label={labelOf(commodity)}>
          <p className="text-sm font-semibold text-ink-soft">
            {labelOf(commodity)} · {t("mandi.count", { count: rows.length })} · ₹ / {t("common.qtl")}
          </p>
          <ul className="space-y-3">
            {rows.map((r) => {
              const older = r.arrivalDate < data.today;
              return (
                <li key={[r.state, r.district, r.market, r.commodity, r.variety, r.grade, r.arrivalDate].join("|")}>
                  <Card className="p-4 sm:p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <p className="text-lg font-bold text-ink">{r.market}</p>
                        <p className="text-sm text-ink-soft">
                          {r.district}, {r.state} · {r.variety} · {r.grade}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                          <span className="text-ink-soft">{t("mandi.reportedOn", { date: formatReportDate(r.arrivalDate) })}</span>
                          {older && (
                            <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-[#3a3214]">{t("mandi.olderReport")}</span>
                          )}
                        </p>
                      </div>
                      <dl className="grid grid-cols-3 gap-3 text-center sm:min-w-[22rem]">
                        <div className="rounded-xl bg-surface-alt p-2">
                          <dt className="text-xs text-ink-soft">{t("mandi.min")}</dt>
                          <dd className="font-bold tabular-nums">{formatRupees(r.minPrice)}</dd>
                        </div>
                        <div className="rounded-xl bg-leaf-soft p-2">
                          <dt className="text-xs font-semibold text-ink">{t("mandi.modal")}</dt>
                          <dd className="text-lg font-extrabold tabular-nums">{formatRupees(r.modalPrice)}</dd>
                        </div>
                        <div className="rounded-xl bg-surface-alt p-2">
                          <dt className="text-xs text-ink-soft">{t("mandi.max")}</dt>
                          <dd className="font-bold tabular-nums">{formatRupees(r.maxPrice)}</dd>
                        </div>
                      </dl>
                      <div className="flex flex-col items-stretch gap-1 lg:shrink-0 lg:items-end">
                        {quantity > 0 && (
                          <p className="text-sm text-ink-soft lg:text-right">
                            {t("calc.gross")} ({quantity} × {formatRupees(r.modalPrice)}):{" "}
                            <span className="font-bold text-ink tabular-nums">{formatRupees(quantity * r.modalPrice)}</span>
                          </p>
                        )}
                        <button type="button" onClick={() => openCompare(r)} className={`${buttonStyles.secondary} min-h-11 lg:whitespace-nowrap`}>
                          <Scale className="h-4 w-4" aria-hidden /> {t("mandi.compare")}
                        </button>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Source and reliability notes — always visible when data was received */}
      {data && (
        <Card className="space-y-2 text-sm">
          <p className="flex items-start gap-2 font-semibold text-ink">
            <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden />
            <a href={data.source.url} target="_blank" rel="noopener noreferrer" className="underline">
              {t("mandi.source")}
            </a>
          </p>
          {summary?.latestDate && <p className="text-ink-soft">{t("mandi.reportedOn", { date: formatReportDate(summary.latestDate) })}</p>}
          <p className="text-ink-soft">{t("mandi.lastFetched", { time: formatFetchTime(data.lastSuccessfulFetch) })}</p>
          <p className="text-ink-soft">{t("mandi.dailyNote")}</p>
          <p className="text-ink-soft">{t("mandi.referenceNote")}</p>
        </Card>
      )}

      {compare && (
        <BuyerFormDialog
          preset={compare}
          onClose={() => {
            setCompare(null);
          }}
          onSaved={(name) => setAdded(name)}
        />
      )}
    </div>
  );
}

function Notice({ tone, icon: Icon, children }: { tone: "gold" | "loss"; icon: typeof Info; children: React.ReactNode }) {
  return (
    <div
      role={tone === "loss" ? "alert" : "status"}
      className={`flex flex-wrap items-start gap-2 rounded-xl p-3 font-semibold ${
        tone === "loss" ? "bg-loss/10 text-loss" : "bg-gold-soft text-ink ring-1 ring-line"
      }`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="flex flex-1 flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-surface px-3 text-ink ring-1 ring-line">
      <RefreshCw className="h-4 w-4" aria-hidden /> {label}
    </button>
  );
}
