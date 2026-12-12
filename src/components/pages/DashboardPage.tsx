"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  MapPin,
  Mic,
  Minus,
  Package,
  Percent,
  Plus,
  RefreshCw,
  Sprout,
  TrendingDown,
  TrendingUp,
  Trophy,
  Truck,
  Warehouse,
  WifiOff,
} from "lucide-react";
import HeroField from "@/components/dashboard/HeroField";
import { CROP_COLOR, CropArt, DASH_CROPS, VehicleArt } from "@/components/dashboard/CropArt";
import TalkDialog from "@/components/TalkDialog";
import { useLanguage } from "@/context/LanguageContext";
import { useCommodityLabel } from "@/lib/commodity";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import { formatFetchTime, formatReportDate, loadMandiPrices, useMandiPrices } from "@/lib/mandiApi";
import { VEHICLES, evaluateMandis, holdSignal, pickMandis, verdict, type MandiResult, type Vehicle } from "@/lib/mandiCompare";
import { saleStore, toNumber, useSale } from "@/lib/saleStore";

const PLACE_KEY = "fasalniti_place";
const BAG_QTL = 0.5; // one bori = 50 kg
const press = "transition-transform active:translate-y-0.5 shadow-[0_3px_0_rgba(28,25,23,0.18)] active:shadow-none";
const tap = "min-h-[52px] min-w-[52px]";

/** Smooth roll-up of a number (instant when the phone asks for less motion). */
function useCountUp(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const ms = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650;
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const k = ms ? Math.min(1, (now - start) / ms) : 1;
      const v = Math.round(a + (value - a) * (1 - (1 - k) ** 3));
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

function Money({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`font-display tabular-nums ${className}`}>{formatRupees(useCountUp(value))}</span>;
}

function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 text-xl font-bold text-ink">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg text-on-brand">{n}</span>
      <span className="break-words">{children}</span>
    </h2>
  );
}

function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`${tap} ${press} flex items-center justify-center rounded-2xl border-2 border-line bg-surface text-ink hover:border-leaf`}>
      {children}
    </button>
  );
}

function Slider(props: {
  icon: React.ReactNode;
  label: string;
  value: number;
  shown: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block rounded-2xl bg-surface-alt p-3">
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold text-ink">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-loss">{props.icon}</span>
          <span className="break-words">{props.label}</span>
        </span>
        <span className="shrink-0 font-display text-xl font-bold tabular-nums text-ink">{props.shown}</span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        aria-label={props.label}
        className="mt-1 h-[52px] w-full cursor-pointer accent-[var(--brand)]"
      />
    </label>
  );
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-2xl bg-[linear-gradient(90deg,var(--surface-alt),#efe6d2,var(--surface-alt))] ${className}`} />;
}

/** 7-day modal price line (state median per report date). */
function TrendChart({ points }: { points: { date: string; modalPrice: number }[] }) {
  const W = 340, H = 170, PX = 34, PY = 26;
  const ys = points.map((p) => p.modalPrice);
  const lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const x = (i: number) => (points.length === 1 ? W / 2 : PX + (i * (W - 2 * PX)) / (points.length - 1));
  const y = (v: number) => (hi === lo ? H / 2 : H - PY - ((v - lo) / span) * (H - 2 * PY));
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.modalPrice)}`).join(" ");
  const short = (iso: string) => formatReportDate(iso).split(" ").slice(0, 2).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={points.map((p) => `${short(p.date)} ${formatRupees(p.modalPrice)}`).join(", ")}>
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d98a1c" stopOpacity=".35" />
          <stop offset="1" stopColor="#d98a1c" stopOpacity="0" />
        </linearGradient>
      </defs>
      {points.length > 1 && <path d={`${line} L${x(points.length - 1)} ${H - 8} L${x(0)} ${H - 8}Z`} fill="url(#trendFill)" />}
      <path d={line} fill="none" stroke="#1f5e3b" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.date}>
          <circle cx={x(i)} cy={y(p.modalPrice)} r="5" fill="#fff" stroke="#1f5e3b" strokeWidth="2.5" />
          {(i === 0 || i === points.length - 1 || p.modalPrice === hi || p.modalPrice === lo) && (
            <text x={x(i)} y={y(p.modalPrice) - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill="#1c1917" className="font-display">
              {formatRupees(p.modalPrice)}
            </text>
          )}
          <text x={x(i)} y={H - 2} textAnchor="middle" fontSize="11" fill="#57534e">
            {short(p.date)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function DashboardPage() {
  const { t } = useLanguage();
  const labelOf = useCommodityLabel();
  const sale = useSale();
  const [talking, setTalking] = useState(false);
  // Close the conversation if this page is hidden by navigation (Next.js keeps pages mounted).
  useEffect(() => () => setTalking(false), []);

  // ---- Place (remembered on this phone) ----
  const [place, setPlaceState] = useState({ state: "", district: "" });
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as { state?: unknown; district?: unknown } | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      if (saved && typeof saved.state === "string") setPlaceState({ state: saved.state, district: typeof saved.district === "string" ? saved.district : "" });
    } catch {
      // storage unavailable or corrupted: start fresh
    }
  }, []);
  const setPlace = (p: { state: string; district: string }) => {
    setPlaceState(p);
    try {
      localStorage.setItem(PLACE_KEY, JSON.stringify(p));
    } catch {
      // storage unavailable
    }
  };

  // ---- Official prices: all-India first (to know which states report), then the farmer's state ----
  const all = useMandiPrices({ commodity: sale.crop });
  const allSummary = all.status === "ok" ? all.data.summary : null;
  const states = allSummary?.options.states ?? [];
  const busiestState = useMemo(() => {
    const counts = new Map<string, number>();
    allSummary?.rows.forEach((r) => counts.set(r.state, (counts.get(r.state) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  }, [allSummary]);
  const state = states.includes(place.state) ? place.state : states.includes("Haryana") ? "Haryana" : busiestState;
  const entry = useMandiPrices({ commodity: sale.crop, state: state || undefined });
  const data = entry.status === "ok" ? entry.data : null;
  const summary = data?.summary ?? null;
  const rows = useMemo(() => summary?.rows ?? [], [summary]);
  const districts = summary?.options.districts ?? [];
  const district = districts.includes(place.district) ? place.district : "";
  const trend = summary?.trend ?? []; // older servers don't send a trend yet
  const loading = entry.status === "loading" || all.status === "loading";
  const offline = entry.status === "error" || (data?.status === "unavailable" && data.reason !== "no_data");
  const empty = !loading && !offline && rows.length === 0;
  const retry = () => {
    void loadMandiPrices({ commodity: sale.crop }, true);
    if (state) void loadMandiPrices({ commodity: sale.crop, state }, true);
  };

  // ---- The farmer's lot and costs ----
  const qty = toNumber(sale.quantityInput);
  const setQty = (n: number) => saleStore.set({ quantityInput: String(Math.max(0, Math.round(n * 2) / 2)) });
  const [unit, setUnit] = useState<"qtl" | "bag">("qtl");
  const [vehicle, setVehicle] = useState<Vehicle>("tractor");
  const [ratePerKm, setRatePerKm] = useState(VEHICLES.tractor.ratePerKm);
  const [hamali, setHamali] = useState(10);
  const [storage, setStorage] = useState(0);
  const [aadhat, setAadhat] = useState(2);
  const [km, setKm] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [holdCost, setHoldCost] = useState(20);
  const growCost = toNumber(sale.costInput);

  const mandis = useMemo(() => pickMandis(rows, district).map((m) => ({ ...m, distanceKm: km[m.id] ?? m.distanceKm })), [rows, district, km]);
  const results = useMemo(
    () => evaluateMandis(mandis, { quantity: qty, vehicle, ratePerKm, hamaliPerQtl: hamali, storagePerQtl: storage, aadhatPct: aadhat }, growCost),
    [mandis, qty, vehicle, ratePerKm, hamali, storage, aadhat, growCost]
  );
  const v = verdict(results);
  const selected: MandiResult | undefined = results.find((r) => r.mandi.id === selectedId) ?? results[0];
  const hold = holdSignal(trend, holdCost);
  const cropLabel = labelOf(sale.crop);
  const tiles = (DASH_CROPS as readonly string[]).includes(sale.crop) ? DASH_CROPS : [sale.crop, ...DASH_CROPS];

  return (
    <div className="space-y-6">
      {/* ---------- Hero ---------- */}
      <section className="grid gap-5 overflow-hidden rounded-3xl border border-line bg-surface p-4 sm:p-6 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div className="order-2 space-y-4 lg:order-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[52px] items-center gap-1 rounded-full bg-gold-soft px-3 ring-1 ring-line">
              <MapPin className="h-5 w-5 shrink-0 text-loss" aria-hidden />
              <select
                value={state}
                disabled={!states.length}
                onChange={(e) => setPlace({ state: e.target.value, district: "" })}
                aria-label={t("dash.state")}
                className="max-w-[11rem] bg-transparent py-2 font-semibold text-ink outline-none"
              >
                {!states.length && <option value="">{t("dash.state")}</option>}
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="text-ink-soft" aria-hidden>·</span>
              <select
                value={district}
                disabled={!districts.length}
                onChange={(e) => setPlace({ state, district: e.target.value })}
                aria-label={t("dash.district")}
                className="max-w-[10rem] bg-transparent py-2 font-semibold text-ink outline-none"
              >
                <option value="">{t("dash.anyDistrict")}</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </span>
            <button
              type="button"
              onClick={() => setTalking(true)}
              className={`${tap} ${press} inline-flex items-center gap-2 rounded-full bg-brand px-4 font-bold text-on-brand`}
            >
              <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-wheat text-ink">
                <span className="absolute inset-0 animate-ping rounded-full bg-wheat/40 motion-reduce:hidden" aria-hidden />
                <Mic className="relative h-4 w-4" aria-hidden />
              </span>
              {t("dash.talk")}
            </button>
          </div>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">{t("dash.heroTitle")}</h1>
          <p className="max-w-xl text-lg text-ink-soft">{t("dash.heroSub")}</p>
          <a href="#calc" className={`${press} inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-wheat px-6 text-lg font-extrabold text-ink`}>
            {t("dash.cta")} <ArrowRight className="h-5 w-5" aria-hidden />
          </a>
        </div>
        <div className="order-1 h-56 sm:h-72 lg:order-2 lg:h-80">
          <HeroField color={CROP_COLOR[sale.crop] ?? CROP_COLOR.wheat} density={80 + qty * 8} />
        </div>
      </section>

      {/* ---------- Crop tiles ---------- */}
      <section aria-labelledby="pick-crop" className="space-y-3">
        <h2 id="pick-crop" className="text-xl font-bold text-ink">
          {t("dash.pickCrop")}
        </h2>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {tiles.map((c) => {
            const on = c === sale.crop;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  saleStore.set({ crop: c });
                  setKm({});
                  setSelectedId(null);
                }}
                className={`${press} flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center text-sm font-bold text-ink ${
                  on ? "border-wheat bg-gold-soft" : "border-line bg-surface hover:border-leaf"
                }`}
              >
                <CropArt crop={c} className="h-11 w-11" />
                <span className="line-clamp-2 break-words leading-tight">{labelOf(c)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ---------- Today's mandi rates ---------- */}
      <section aria-labelledby="ticker" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="ticker" className="text-xl font-bold text-ink">
            {t("dash.ticker")} · {cropLabel}
          </h2>
          {summary?.latestDate && <p className="text-sm text-ink-soft">{t("dash.source", { date: formatReportDate(summary.latestDate) })}</p>}
        </div>

        {data?.status === "stale" && rows.length > 0 && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gold-soft p-3 ring-1 ring-line">
            <p className="font-semibold text-ink">{t("dash.lastSynced", { time: formatFetchTime(data.lastSuccessfulFetch) })}</p>
            <button type="button" onClick={retry} className={`${tap} ${press} inline-flex items-center gap-2 rounded-xl bg-surface px-4 font-bold text-ink ring-1 ring-line`}>
              <RefreshCw className="h-4 w-4" aria-hidden /> {t("dash.retry")}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex gap-3 overflow-hidden" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36 min-w-[220px]" />
            ))}
          </div>
        ) : offline ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-3 font-semibold text-ink">
              <WifiOff className="h-6 w-6 shrink-0 text-loss" aria-hidden /> {t("dash.offline")}
            </p>
            <button type="button" onClick={retry} className={`${tap} ${press} inline-flex items-center gap-2 rounded-xl bg-brand px-5 font-bold text-on-brand`}>
              <RefreshCw className="h-5 w-5" aria-hidden /> {t("dash.retry")}
            </button>
          </div>
        ) : empty ? (
          <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-ink-soft">{t("dash.empty", { place: state || "India", crop: cropLabel })}</p>
        ) : (
          <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
            {rows.slice(0, 10).map((r) => {
              const ref = summary?.referencePrice ?? r.modalPrice;
              const up = r.modalPrice > ref;
              const down = r.modalPrice < ref;
              return (
                <li key={`${r.market}|${r.variety}|${r.grade}|${r.arrivalDate}`} className="min-w-[230px] snap-start rounded-2xl border border-line bg-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="line-clamp-1 font-bold text-ink">{r.market}</p>
                      <p className="line-clamp-1 text-sm text-ink-soft">
                        {r.district} · {r.variety}
                      </p>
                    </div>
                    {(up || down) && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 text-xs font-bold ${up ? "bg-leaf-soft text-profit" : "bg-[#fbe7dc] text-loss"}`}
                        title={t(up ? "dash.aboveAvg" : "dash.belowAvg")}
                      >
                        {up ? <ArrowUp className="h-3.5 w-3.5" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden />}
                        <span className="sr-only">{t(up ? "dash.aboveAvg" : "dash.belowAvg")}</span>
                        {formatRupees(Math.abs(r.modalPrice - ref))}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-ink">{formatRupees(r.modalPrice)}</p>
                  <p className="text-sm text-ink-soft">
                    {t("dash.modal")} · {t("dash.perQtl")}
                  </p>
                  <div className="mt-2 flex justify-between gap-2 text-sm">
                    <span className="text-ink-soft">
                      {t("dash.min")} <b className="font-display tabular-nums text-ink">{formatRupees(r.minPrice)}</b>
                    </span>
                    <span className="text-ink-soft">
                      {t("dash.max")} <b className="font-display tabular-nums text-ink">{formatRupees(r.maxPrice)}</b>
                    </span>
                  </div>
                  {summary?.latestDate && r.arrivalDate !== summary.latestDate && (
                    <p className="mt-1 text-xs font-semibold text-loss">{t("dash.reported", { date: formatReportDate(r.arrivalDate) })}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------- Calculator ---------- */}
      <section id="calc" className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="min-w-0 space-y-6">
          {/* Step 1 */}
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 sm:p-6">
            <StepTitle n={1}>{t("dash.step1")}</StepTitle>
            <div className="inline-flex rounded-2xl bg-surface-alt p-1" role="group">
              {(["qtl", "bag"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={unit === u}
                  onClick={() => setUnit(u)}
                  className={`min-h-[52px] rounded-xl px-4 font-bold ${unit === u ? "bg-surface text-ink shadow" : "text-ink-soft"}`}
                >
                  {t(u === "qtl" ? "dash.quintal" : "dash.bags")}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <RoundButton label={t("dash.less")} onClick={() => setQty(qty - (unit === "qtl" ? 1 : BAG_QTL))}>
                <Minus className="h-6 w-6" aria-hidden />
              </RoundButton>
              <label className="flex min-w-0 flex-1 flex-col items-center rounded-2xl bg-surface-alt px-3 py-2">
                <input
                  inputMode="decimal"
                  value={unit === "qtl" ? sale.quantityInput : String(qty / BAG_QTL)}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/[^\d.]/g, ""));
                    if (Number.isFinite(n)) setQty(unit === "qtl" ? n : n * BAG_QTL);
                  }}
                  aria-label={t(unit === "qtl" ? "dash.quintal" : "dash.bags")}
                  className="w-full bg-transparent text-center font-display text-4xl font-bold tabular-nums text-ink outline-none"
                />
                <span className="text-sm font-semibold text-ink-soft">
                  {unit === "qtl" ? t("dash.quintal") : `${t("dash.bags")} = ${qty} ${t("dash.quintal")}`}
                </span>
              </label>
              <RoundButton label={t("dash.more")} onClick={() => setQty(qty + (unit === "qtl" ? 1 : BAG_QTL))}>
                <Plus className="h-6 w-6" aria-hidden />
              </RoundButton>
            </div>
            <input
              type="range"
              min={1}
              max={500}
              value={Math.min(500, Math.max(1, qty))}
              onChange={(e) => setQty(Number(e.target.value))}
              aria-label={t("dash.quintal")}
              className="h-[52px] w-full cursor-pointer accent-[var(--brand)]"
            />
          </div>

          {/* Step 2 */}
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 sm:p-6">
            <StepTitle n={2}>{t("dash.step2")}</StepTitle>
            {loading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-44" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">
                {offline ? t("dash.offline") : t("dash.empty", { place: state || "India", crop: cropLabel })}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {results.map((r, i) => {
                  const isBest = i === 0 && results.length > 1;
                  const isSel = selected?.mandi.id === r.mandi.id;
                  return (
                    <div key={r.mandi.id} className={`relative rounded-2xl border-2 p-3 ${isBest ? "border-wheat bg-gold-soft" : isSel ? "border-leaf" : "border-line"}`}>
                      {isBest && (
                        <span className="absolute -top-3 left-3 inline-flex items-center gap-1 rounded-full bg-wheat px-3 py-1 text-xs font-extrabold text-ink shadow">
                          <Trophy className="h-3.5 w-3.5" aria-hidden /> {t("dash.best")}
                        </span>
                      )}
                      <button type="button" onClick={() => setSelectedId(r.mandi.id)} aria-pressed={isSel} className="block w-full pt-1 text-left">
                        <span className="block break-words text-lg font-bold text-ink">{r.mandi.market}</span>
                        <span className="block text-sm text-ink-soft">
                          {r.mandi.district} · {formatReportDate(r.mandi.date)}
                        </span>
                        <span className="mt-2 flex items-end justify-between gap-2">
                          <span>
                            <span className="block font-display text-2xl font-bold tabular-nums text-ink">{formatRupees(r.mandi.modalPrice)}</span>
                            <span className="text-xs text-ink-soft">{t("dash.perQtl")}</span>
                          </span>
                          <span className="text-right">
                            <span className="block text-xs font-semibold text-ink-soft">{t("dash.inHandShort")}</span>
                            <Money value={r.calc.netSaleRealisation} className={`text-xl font-bold ${r.calc.netSaleRealisation < 0 ? "text-loss" : "text-profit"}`} />
                          </span>
                        </span>
                      </button>
                      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
                        <RoundButton label={`${t("dash.distance")} −5`} onClick={() => setKm({ ...km, [r.mandi.id]: Math.max(0, r.mandi.distanceKm - 5) })}>
                          <Minus className="h-5 w-5" aria-hidden />
                        </RoundButton>
                        <span className="min-w-0 flex-1 text-center">
                          <span className="block font-display text-xl font-bold tabular-nums text-ink">{r.mandi.distanceKm} km</span>
                          <span className="block text-xs text-ink-soft">{km[r.mandi.id] === undefined ? t("dash.distanceHint") : t("dash.distance")}</span>
                        </span>
                        <RoundButton label={`${t("dash.distance")} +5`} onClick={() => setKm({ ...km, [r.mandi.id]: r.mandi.distanceKm + 5 })}>
                          <Plus className="h-5 w-5" aria-hidden />
                        </RoundButton>
                      </div>
                      <p className="mt-2 flex items-center justify-between gap-2 text-sm text-ink-soft">
                        <span className="inline-flex items-center gap-1.5">
                          <Truck className="h-4 w-4 text-loss" aria-hidden /> {t("dash.transportCost")} · {t("dash.trips", { n: r.trips })}
                        </span>
                        <b className="font-display tabular-nums text-loss">−{formatRupees(r.calc.itemizedCosts.freight)}</b>
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 3 */}
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 sm:p-6">
            <StepTitle n={3}>{t("dash.step3")}</StepTitle>
            <div>
              <p className="mb-2 font-semibold text-ink">{t("dash.vehicle")}</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(VEHICLES) as Vehicle[]).map((vh) => (
                  <button
                    key={vh}
                    type="button"
                    aria-pressed={vehicle === vh}
                    onClick={() => {
                      setVehicle(vh);
                      setRatePerKm(VEHICLES[vh].ratePerKm);
                    }}
                    className={`${press} flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center text-sm font-bold text-ink ${
                      vehicle === vh ? "border-wheat bg-gold-soft" : "border-line bg-surface"
                    }`}
                  >
                    <VehicleArt vehicle={vh} />
                    <span className="break-words leading-tight">{t(`dash.${vh}` as TranslationKey)}</span>
                    <span className="text-xs font-semibold text-ink-soft">≤ {VEHICLES[vh].capacityQtl} q</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Slider icon={<Truck className="h-5 w-5" aria-hidden />} label={t("dash.ratePerKm")} value={ratePerKm} shown={formatRupees(ratePerKm)} min={5} max={120} step={1} onChange={setRatePerKm} />
              <Slider icon={<Package className="h-5 w-5" aria-hidden />} label={t("dash.hamali")} value={hamali} shown={formatRupees(hamali)} min={0} max={60} step={1} onChange={setHamali} />
              <Slider icon={<Warehouse className="h-5 w-5" aria-hidden />} label={t("dash.storage")} value={storage} shown={formatRupees(storage)} min={0} max={150} step={5} onChange={setStorage} />
              <Slider icon={<Percent className="h-5 w-5" aria-hidden />} label={t("dash.aadhat")} value={aadhat} shown={`${aadhat}%`} min={0} max={6} step={0.5} onChange={setAadhat} />
            </div>
            <label className="block rounded-2xl bg-surface-alt p-3">
              <span className="flex items-center gap-2 font-semibold text-ink">
                <Sprout className="h-5 w-5 text-leaf" aria-hidden /> {t("dash.growCost")}
              </span>
              <span className="mt-2 flex min-h-[52px] items-center rounded-xl border-2 border-line bg-surface px-3 focus-within:border-leaf">
                <span className="font-display text-xl text-ink-soft">₹</span>
                <input
                  inputMode="numeric"
                  value={sale.costInput}
                  onChange={(e) => saleStore.set({ costInput: e.target.value.replace(/[^\d]/g, "") })}
                  aria-label={t("dash.growCost")}
                  className="w-full bg-transparent px-2 font-display text-xl tabular-nums text-ink outline-none"
                />
              </span>
            </label>
            <p className="text-sm text-ink-soft">{t("dash.costNote")}</p>
          </div>
        </div>

        {/* Result */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          {selected ? <ResultPanel r={selected} growCost={growCost} /> : <Skeleton className="h-96" />}
          {v && (
            <p role="status" className="mt-4 flex gap-3 rounded-2xl bg-gold-soft p-4 font-semibold text-ink ring-1 ring-wheat/50">
              <Trophy className="mt-0.5 h-6 w-6 shrink-0 text-wheat" aria-hidden />
              <span>
                {v.kind === "nearestBest"
                  ? t("dash.verdictNearest", { best: v.best.mandi.market })
                  : t(v.extraTransport > 0 ? "dash.verdictMore" : "dash.verdictPlain", {
                      best: v.best.mandi.market,
                      near: v.nearest.mandi.market,
                      more: formatRupees(v.more),
                      extra: formatRupees(v.extraTransport),
                    })}
              </span>
            </p>
          )}
        </aside>
      </section>

      {/* ---------- 7-day trend + sell now or hold ---------- */}
      <section aria-labelledby="trend" className="grid gap-4 rounded-3xl border border-line bg-surface p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-2">
          <h2 id="trend" className="text-xl font-bold text-ink">
            {t("dash.trendTitle")} · {cropLabel}
            {state ? ` · ${state}` : ""}
          </h2>
          {loading ? <Skeleton className="h-44" /> : trend.length ? <TrendChart points={trend} /> : <p className="text-ink-soft">{t("dash.trendFew")}</p>}
        </div>
        <div className="space-y-3 rounded-2xl bg-surface-alt p-4">
          {hold ? (
            <div className={`flex gap-3 rounded-2xl p-4 ${hold.hold ? "bg-leaf-soft" : "bg-gold-soft"}`}>
              {hold.hold ? <TrendingUp className="h-8 w-8 shrink-0 text-profit" aria-hidden /> : <TrendingDown className="h-8 w-8 shrink-0 text-loss" aria-hidden />}
              <div>
                <p className="font-display text-2xl font-bold text-ink">{t(hold.hold ? "dash.hold" : "dash.sellNow")}</p>
                <p className="text-ink">
                  {hold.hold ? t("dash.holdWhy", { amount: formatRupees(hold.monthlyRise) }) : t("dash.sellNowWhy", { amount: formatRupees(holdCost) })}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-ink-soft">{t("dash.trendFew")}</p>
          )}
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">{t("dash.holdCost")}</p>
            <div className="flex items-center gap-2">
              <RoundButton label={`${t("dash.holdCost")} −5`} onClick={() => setHoldCost(Math.max(0, holdCost - 5))}>
                <Minus className="h-5 w-5" aria-hidden />
              </RoundButton>
              <span className="flex-1 text-center font-display text-2xl font-bold tabular-nums text-ink">{formatRupees(holdCost)}</span>
              <RoundButton label={`${t("dash.holdCost")} +5`} onClick={() => setHoldCost(holdCost + 5)}>
                <Plus className="h-5 w-5" aria-hidden />
              </RoundButton>
            </div>
          </div>
          <p className="text-sm text-ink-soft">{t("dash.holdNote")}</p>
          <Link href="/storage/hold" className="inline-flex min-h-[52px] items-center gap-2 font-bold text-leaf">
            {t("dash.holdLink")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      {talking && <TalkDialog onClose={() => setTalking(false)} />}
    </div>
  );
}

/** Verdict card: gross → costs (proportional bar) → money in hand. */
function ResultPanel({ r, growCost }: { r: MandiResult; growCost: number }) {
  const { t } = useLanguage();
  const c = r.calc;
  const gross = Math.max(1, c.grossRevenue);
  const parts = [
    { key: "dash.transportCost", value: c.itemizedCosts.freight, icon: Truck, color: "bg-loss" },
    { key: "dash.hamali", value: c.itemizedCosts.handling, icon: Package, color: "bg-[#e07a45]" },
    { key: "dash.storage", value: c.itemizedCosts.storage, icon: Warehouse, color: "bg-[#f0a86f]" },
    { key: "dash.aadhat", value: c.itemizedCosts.fees, icon: Percent, color: "bg-wheat" },
  ] as const;
  const net = c.netSaleRealisation;
  return (
    <div className="space-y-4 rounded-3xl border-2 border-brand bg-surface p-5">
      <h2 className="break-words text-lg font-bold text-ink">{t("dash.resultTitle", { mandi: r.mandi.market })}</h2>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-ink-soft">{t("dash.gross")}</span>
        <Money value={c.grossRevenue} className="text-xl font-bold text-ink" />
      </div>
      <div>
        <div className="flex h-7 w-full overflow-hidden rounded-full bg-surface-alt" aria-hidden>
          <div className="bg-profit transition-[width] duration-500" style={{ width: `${Math.max(0, (net / gross) * 100)}%` }} />
          {parts.map((p) => (
            <div key={p.key} className={`${p.color} transition-[width] duration-500`} style={{ width: `${(p.value / gross) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-3 space-y-1.5">
          <li className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-semibold text-ink">
              <span className="h-3 w-3 rounded-full bg-profit" aria-hidden /> {t("dash.kept")}
            </span>
            <span className="font-display tabular-nums text-profit">{Math.round((Math.max(0, net) / gross) * 100)}%</span>
          </li>
          {parts.map((p) => (
            <li key={p.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-ink">
                <span className={`h-3 w-3 shrink-0 rounded-full ${p.color}`} aria-hidden />
                <p.icon className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
                <span className="break-words">{t(p.key)}</span>
              </span>
              <span className="shrink-0 font-display tabular-nums text-loss">−{formatRupees(p.value)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
        <span className="font-semibold text-ink">{t("dash.deductions")}</span>
        <Money value={c.totalSaleExpenses} className="text-lg font-bold text-loss" />
      </div>
      <div className="rounded-2xl bg-leaf-soft p-4 text-center">
        <p className="font-semibold text-ink">{t("dash.inHand")}</p>
        <Money value={net} className={`block text-4xl font-extrabold sm:text-5xl ${net < 0 ? "text-loss" : "text-profit"}`} />
        <p className="mt-1 font-semibold text-ink">{t("dash.netPerQtl", { amount: formatRupees(Math.round(c.netRealisationPerQuintal)) })}</p>
        {growCost > 0 && (
          <p className={`mt-1 text-sm font-bold ${c.netProfit < 0 ? "text-loss" : "text-ink"}`}>{t("dash.afterGrow", { amount: formatRupees(c.netProfit) })}</p>
        )}
      </div>
      <p className="text-xs text-ink-soft">{t("dash.reported", { date: formatReportDate(r.mandi.date) })} · AGMARKNET</p>
    </div>
  );
}
