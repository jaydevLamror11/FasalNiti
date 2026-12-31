"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, Calculator, Check, Handshake, MapPin, RefreshCw, Search, WifiOff } from "lucide-react";
import CommodityPicker from "@/components/CommodityPicker";
import HeroField from "@/components/dashboard/HeroField";
import { CROP_COLOR, CropArt, DASH_CROPS } from "@/components/dashboard/CropArt";
import Sheet from "@/components/Sheet";
import { PlaceSheet } from "@/components/shell/TopBarControls";
import { useLanguage } from "@/context/LanguageContext";
import { useAreaPrices } from "@/lib/areaPrices";
import { calculateNetReturn } from "@/lib/calculator";
import { useCommodityLabel } from "@/lib/commodity";
import { DEFAULT_CULTIVATION_COST, DEFAULT_QUANTITY, INITIAL_BUYERS } from "@/lib/data";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import { formatReportDate } from "@/lib/mandiApi";
import { saleStore, useSale } from "@/lib/saleStore";

export default function HomePage() {
  const { t } = useLanguage();
  const sale = useSale();

  return (
    <div className="space-y-10 lg:space-y-14">
      {/* Hero: the field, one headline, one action */}
      <section className="-mx-4 -mt-4 sm:mx-0 sm:mt-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-12">
        <div className="relative lg:order-2">
          <HeroField
            color={CROP_COLOR[sale.crop] ?? CROP_COLOR.wheat}
            className="h-[16.5rem] sm:h-80 sm:rounded-[1.75rem] lg:h-[27rem]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-bg sm:hidden" aria-hidden />
        </div>
        <div className="relative -mt-8 px-4 sm:mt-8 sm:px-0 lg:order-1 lg:mt-0">
          <h1 className="font-display text-[2.05rem] font-bold leading-[1.08] tracking-[-0.015em] text-ink sm:text-5xl">{t("dash.heroTitle")}</h1>
          <p className="mt-3 max-w-md text-[1.05rem] leading-relaxed text-ink-soft">{t("dash.heroSub")}</p>
          <Link
            href="/dashboard"
            className="press-wheat mt-6 flex min-h-[3.75rem] w-full items-center justify-between gap-3 rounded-2xl bg-wheat pl-5 pr-2 text-lg font-extrabold text-[#1c1917] sm:inline-flex sm:w-auto sm:min-w-[22rem]"
          >
            <span className="flex items-center gap-3">
              <Calculator className="h-6 w-6 shrink-0" aria-hidden />
              {t("dash.cta")}
            </span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1c1917]/10">
              <ArrowRight className="h-5 w-5" aria-hidden />
            </span>
          </Link>
        </div>
      </section>

      <CropTiles />
      <RateBoard />
      <WhyStrip />

      {/* Selling direct is FasalNiti's other half */}
      <Link
        href="/app"
        className="group flex items-center gap-4 rounded-[1.75rem] border border-line bg-surface p-4 transition-colors hover:border-brand sm:p-6"
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-leaf-soft text-brand">
          <Handshake className="h-7 w-7" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl font-bold leading-tight text-ink">{t("home.sellDirect")}</span>
          <span className="mt-1 block text-ink-soft">{t("home.sellDirectSub")}</span>
        </span>
        <ArrowRight className="h-6 w-6 shrink-0 text-brand transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
    </div>
  );
}

/** Quick-tap crop tiles: picking one tints the field and switches the rate board below. */
function CropTiles() {
  const { t } = useLanguage();
  const labelOf = useCommodityLabel();
  const sale = useSale();
  const [picking, setPicking] = useState(false);
  const extra = !(DASH_CROPS as readonly string[]).includes(sale.crop);

  return (
    <section aria-labelledby="crop-h">
      <h2 id="crop-h" className="font-display text-[1.4rem] font-bold leading-tight text-ink">
        {t("home.pickCrop")}
      </h2>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-3">
        {DASH_CROPS.map((c) => {
          const on = c === sale.crop;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => saleStore.set({ crop: c })}
              className={`relative flex min-h-[6.4rem] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-2 text-center transition-colors ${
                on ? "border-wheat bg-gold-soft" : "border-line bg-surface hover:border-brand"
              }`}
            >
              {on && (
                <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-wheat text-[#1c1917]" aria-hidden>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              )}
              <CropArt crop={c} className="h-12 w-12" />
              <span className="line-clamp-2 text-[0.92rem] font-semibold leading-tight text-ink">{labelOf(c)}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setPicking(true)}
          aria-pressed={extra}
          className={`flex min-h-[6.4rem] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-2 text-center ${
            extra ? "border-wheat bg-gold-soft" : "border-dashed border-line bg-transparent hover:border-brand"
          }`}
        >
          {extra ? (
            <CropArt crop={sale.crop} className="h-12 w-12" />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-alt text-ink-soft">
              <Search className="h-6 w-6" aria-hidden />
            </span>
          )}
          <span className="line-clamp-2 text-[0.92rem] font-semibold leading-tight text-ink">{extra ? labelOf(sale.crop) : t("home.moreCrops")}</span>
        </button>
      </div>
      {picking && (
        <Sheet title={t("home.moreCrops")} onClose={() => setPicking(false)}>
          <CommodityPicker
            value={sale.crop}
            onChange={(key) => {
              saleStore.set({ crop: key });
              setPicking(false);
            }}
          />
        </Sheet>
      )}
    </section>
  );
}

/** Today's rates, styled after the painted rate boards at mandi gates. */
function RateBoard() {
  const { t } = useLanguage();
  const labelOf = useCommodityLabel();
  const sale = useSale();
  const area = useAreaPrices(sale.crop);
  const [placing, setPlacing] = useState(false);
  const latest = area.summary?.latestDate ?? null;
  const cards = area.rows.slice(0, 12);

  return (
    <section aria-labelledby="board-h" className="-mx-4 overflow-hidden bg-board text-on-board sm:mx-0 sm:rounded-[1.75rem]">
      <div className="flex items-start justify-between gap-3 px-4 pb-4 pt-5 sm:px-6">
        <div className="min-w-0">
          <h2 id="board-h" className="font-display text-[1.4rem] font-bold leading-tight">
            {t("dash.ticker")}
          </h2>
          <p className="mt-1 text-[0.95rem] opacity-80">
            {labelOf(sale.crop)} · {area.state || "—"}
            {latest ? ` · ${formatReportDate(latest)}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPlacing(true)}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#ffffff]/12 px-3.5 text-[0.95rem] font-bold ring-1 ring-[#ffffff]/25"
        >
          <MapPin className="h-4 w-4" aria-hidden /> {t("home.change")}
        </button>
      </div>

      {area.demo && (
        <p className="mx-4 mb-3 rounded-xl bg-wheat px-3 py-2 text-sm font-bold text-[#1c1917] sm:mx-6">{t("dash.demoPrices")}</p>
      )}

      {area.loading ? (
        <div className="flex gap-3 overflow-hidden px-4 pb-5 sm:px-6" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[11.5rem] w-[13.5rem] shrink-0 animate-pulse rounded-2xl bg-[#ffffff]/12" />
          ))}
        </div>
      ) : area.offline ? (
        <div role="alert" className="mx-4 mb-5 flex flex-col items-start gap-3 rounded-2xl bg-[#ffffff]/10 p-4 sm:mx-6">
          <p className="flex items-center gap-3 font-semibold">
            <WifiOff className="h-6 w-6 shrink-0" aria-hidden /> {t(area.notConfigured ? "mandi.notConfigured" : "dash.offline")}
          </p>
          {!area.notConfigured && (
            <button
              type="button"
              onClick={area.retry}
              className="press-wheat flex min-h-[3.25rem] items-center gap-2 rounded-xl bg-wheat px-5 font-bold text-[#1c1917]"
            >
              <RefreshCw className="h-5 w-5" aria-hidden /> {t("dash.retry")}
            </button>
          )}
        </div>
      ) : area.empty ? (
        <p className="mx-4 mb-5 rounded-2xl bg-[#ffffff]/10 p-4 sm:mx-6">{t("dash.empty", { place: area.state || "India", crop: labelOf(sale.crop) })}</p>
      ) : (
        <ul className="no-scrollbar relative flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-5 sm:scroll-px-6 sm:px-6" aria-label={t("dash.ticker")}>
          {cards.map((r) => {
            const change = r.prevModalPrice === null ? null : r.modalPrice - r.prevModalPrice;
            return (
              <li key={`${r.market}|${r.variety}|${r.grade}`} className="w-[13.75rem] shrink-0 snap-start rounded-2xl bg-surface p-4 text-ink">
                <p className="truncate font-bold leading-snug">{r.market.replace(/ APMC$/, "")}</p>
                <p className="truncate text-sm text-ink-soft">
                  {r.district} · {r.variety}
                </p>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <p className="font-display text-[2.1rem] font-bold leading-none tabular-nums">{formatRupees(r.modalPrice)}</p>
                  {change !== null && change !== 0 && (
                    <span
                      className={`mb-0.5 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[0.85rem] font-bold tabular-nums ${
                        change > 0 ? "bg-leaf-soft text-profit" : "bg-[#fbe6da] text-loss"
                      }`}
                      title={t("home.vsPrev", { date: formatReportDate(r.prevDate) })}
                    >
                      {change > 0 ? <ArrowUp className="h-3.5 w-3.5" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden />}
                      <span className="sr-only">{t(change > 0 ? "home.up" : "home.down")}</span>
                      {formatRupees(Math.abs(change))}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {t("dash.modal")} · {t("dash.perQtl")}
                </p>
                <div className="mt-3 flex justify-between gap-2 border-t border-line pt-3 text-sm text-ink-soft">
                  <span>
                    {t("dash.min")} <b className="font-display font-semibold tabular-nums text-ink">{formatRupees(r.minPrice)}</b>
                  </span>
                  <span>
                    {t("dash.max")} <b className="font-display font-semibold tabular-nums text-ink">{formatRupees(r.maxPrice)}</b>
                  </span>
                </div>
                {latest && r.arrivalDate !== latest && (
                  <p className="mt-2 text-xs font-semibold text-loss">{t("dash.reported", { date: formatReportDate(r.arrivalDate) })}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/prices" className="flex min-h-14 items-center justify-between border-t border-[#ffffff]/15 px-4 font-bold sm:px-6">
        {t("home.seeAll")}
        <ArrowRight className="h-5 w-5" aria-hidden />
      </Link>
      {placing && <PlaceSheet onClose={() => setPlacing(false)} />}
    </section>
  );
}

/** "The highest price is not the most money": the same lot, three ways, as kept-vs-cut bars. */
function WhyStrip() {
  const { t } = useLanguage();
  const rows: { id: string; label: TranslationKey }[] = [
    { id: "buyer-local-mandi", label: "home.cardMandi" },
    { id: "buyer-distant-factory", label: "home.cardFarMill" },
    { id: "buyer-direct-mill", label: "home.cardDirect" },
  ];
  const calcs = rows.map((r) => ({ ...r, c: calculateNetReturn(INITIAL_BUYERS.find((b) => b.id === r.id)!, DEFAULT_QUANTITY, DEFAULT_CULTIVATION_COST) }));
  const maxGross = Math.max(...calcs.map((x) => x.c.grossRevenue));
  const best = Math.max(...calcs.map((x) => x.c.netSaleRealisation));
  const topPrice = Math.max(...calcs.map((x) => x.c.quotedPrice));
  const mandi = calcs[0].c.netSaleRealisation;

  return (
    <section aria-labelledby="why-h" className="rounded-[1.75rem] border border-line bg-surface p-4 sm:p-6">
      <h2 id="why-h" className="font-display text-[1.4rem] font-bold leading-tight text-ink">
        {t("home.illusionTitle")}
      </h2>
      <p className="mt-1 text-ink-soft">{t("home.illusionSub")}</p>
      <ul className="mt-5 space-y-5">
        {calcs.map(({ id, label, c }) => {
          const isBest = c.netSaleRealisation === best;
          return (
            <li key={id}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-ink">{t(label)}</span>
                {isBest ? (
                  <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-on-brand">{t("home.mostMoney")}</span>
                ) : c.quotedPrice === topPrice ? (
                  <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-ink ring-1 ring-wheat">{t("home.highestPrice")}</span>
                ) : null}
                <span className="ml-auto text-sm text-ink-soft">
                  {t("common.price")} <b className="font-display tabular-nums text-ink">{formatRupees(c.quotedPrice)}</b>
                </span>
              </div>
              <div className="mt-2 flex h-4 overflow-hidden rounded-full bg-surface-alt" aria-hidden>
                <div className="bg-profit" style={{ width: `${(c.netSaleRealisation / maxGross) * 100}%` }} />
                <div className="bg-loss" style={{ width: `${(c.totalSaleExpenses / maxGross) * 100}%` }} />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-loss">
                  −{formatRupees(c.totalSaleExpenses)} {t("common.costs").toLowerCase()}
                </span>
                <span className={`font-display text-xl font-bold tabular-nums ${isBest ? "text-profit" : "text-ink"}`}>{formatRupees(c.netSaleRealisation)}</span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 rounded-2xl bg-gold-soft p-4 font-semibold text-ink">{t("home.illusionResult", { amount: formatRupees(best - mandi) })}</p>
      <p className="mt-2 text-sm text-ink-soft">{t("common.exampleNote")}</p>
    </section>
  );
}
