"use client";

import React, { useLayoutEffect, useState } from "react";
import { X } from "lucide-react";
import Assistant from "@/components/Assistant";
import Link from "next/link";
import { ArrowRight, BadgeIndianRupee, ClipboardCheck, Handshake, Landmark, Languages, ListOrdered, Mic, PackagePlus, ShoppingBasket, Trophy, Warehouse } from "lucide-react";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { LanguageGrid } from "@/components/LanguagePicker";
import { useLanguage } from "@/context/LanguageContext";
import { calculateNetReturn } from "@/lib/calculator";
import { DEFAULT_CULTIVATION_COST, DEFAULT_QUANTITY, INITIAL_BUYERS } from "@/lib/data";
import { formatRupees, type TranslationKey } from "@/lib/i18n";

const EXAMPLE: { id: string; label: TranslationKey }[] = [
  { id: "buyer-local-mandi", label: "home.cardMandi" },
  { id: "buyer-distant-factory", label: "home.cardFarMill" },
  { id: "buyer-direct-mill", label: "home.cardDirect" },
];

const QUICK: { href: string; icon: typeof Trophy; title: TranslationKey; desc: TranslationKey }[] = [
  { href: "/app", icon: Trophy, title: "side.bestPrice", desc: "calc.sub" },
  { href: "/prices", icon: BadgeIndianRupee, title: "side.mandiPrices", desc: "mandi.sub" },
  { href: "/app/list", icon: PackagePlus, title: "side.listProduce", desc: "list.sub" },
  { href: "/app/quality", icon: ClipboardCheck, title: "side.quality", desc: "quality.sub" },
  { href: "/storage", icon: Warehouse, title: "side.warehouses", desc: "store.sub" },
  { href: "/storage/loan", icon: Landmark, title: "side.loan", desc: "loan.sub" },
  { href: "/buyers/market", icon: ShoppingBasket, title: "side.produceForSale", desc: "market.sub" },
  { href: "/app/voice", icon: Mic, title: "nav.voice", desc: "voice.sub" },
];

export default function HomePage() {
  const { t } = useLanguage();
  const [talking, setTalking] = useState(false);
  // Close the conversation if this page is hidden by navigation (Next.js keeps pages mounted).
  useLayoutEffect(() => () => setTalking(false), []);

  const cards = EXAMPLE.map((e) => {
    const buyer = INITIAL_BUYERS.find((b) => b.id === e.id)!;
    return { ...e, calc: calculateNetReturn(buyer, DEFAULT_QUANTITY, DEFAULT_CULTIVATION_COST) };
  });
  const highestPrice = Math.max(...cards.map((c) => c.calc.quotedPrice));
  const mostMoney = Math.max(...cards.map((c) => c.calc.netSaleRealisation));
  const mandi = cards[0].calc.netSaleRealisation;

  return (
    <div className="space-y-6">
      <PageHeader title={t("home.title")} sub={t("home.sub")} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/app">
          {t("home.ctaSell")} <ArrowRight className="h-5 w-5" aria-hidden />
        </ButtonLink>
        <ButtonLink href="/buyers" variant="secondary">
          {t("home.ctaBuyer")}
        </ButtonLink>
      </div>

      {/* Talk to FasalNiti */}
      <button
        type="button"
        onClick={() => setTalking(true)}
        className="flex w-full flex-col items-start gap-4 rounded-3xl bg-brand p-6 text-left text-on-brand shadow-md transition-transform active:scale-[0.99] sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <span className="flex items-center gap-4">
          <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gold text-[#3a3214]">
            <span className="absolute inset-0 animate-ping rounded-full bg-gold/40" aria-hidden />
            <Mic className="relative h-8 w-8" aria-hidden />
          </span>
          <span>
            <span className="block text-2xl font-extrabold">{t("home.voiceTitle")}</span>
            <span className="mt-1 block opacity-90">{t("home.voiceSub")}</span>
          </span>
        </span>
        <span className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-gold px-5 font-bold text-[#3a3214]">
          <Mic className="h-5 w-5" aria-hidden /> {t("home.voiceCta")}
        </span>
      </button>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {/* Quick actions */}
          <div className="grid gap-4 sm:grid-cols-2">
            {QUICK.map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className="group flex gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-leaf"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-leaf-soft text-leaf">
                  <q.icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-lg font-bold text-ink">
                    {t(q.title)}
                    <ArrowRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-ink-soft">{t(q.desc)}</span>
                </span>
              </Link>
            ))}
          </div>

          {/* Highest price vs most money */}
          <Card className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-ink">{t("home.illusionTitle")}</h2>
              <p className="text-ink-soft">{t("home.illusionSub")}</p>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {cards.map(({ id, label, calc }) => {
                const isBest = calc.netSaleRealisation === mostMoney;
                return (
                  <div
                    key={id}
                    className={`rounded-2xl border p-4 ${isBest ? "border-2 border-leaf bg-leaf-soft/50" : "border-line"}`}
                  >
                    <div className="flex min-h-12 items-start justify-between gap-2">
                      <h3 className="font-bold text-ink">{t(label)}</h3>
                      {isBest ? (
                        <span className="shrink-0 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-on-brand">{t("home.mostMoney")}</span>
                      ) : calc.quotedPrice === highestPrice ? (
                        <span className="shrink-0 rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-[#3a3214]">{t("home.highestPrice")}</span>
                      ) : null}
                    </div>
                    <dl className="mt-3 space-y-1.5">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-soft">{t("common.price")}</dt>
                        <dd className="font-semibold tabular-nums">{formatRupees(calc.quotedPrice)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-soft">{t("common.costs")}</dt>
                        <dd className="font-semibold tabular-nums text-loss">−{formatRupees(calc.totalSaleExpenses)}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                        <dt className="font-bold text-ink">{t("common.inHand")}</dt>
                        <dd className="text-xl font-extrabold tabular-nums text-ink">{formatRupees(calc.netSaleRealisation)}</dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
            </div>
            <p className="rounded-xl bg-gold-soft p-4 font-semibold text-ink ring-1 ring-line">
              {t("home.illusionResult", { amount: formatRupees(mostMoney - mandi) })}
            </p>
            <p className="text-sm text-ink-soft">{t("common.exampleNote")}</p>
          </Card>

          {/* How it works */}
          <Card className="space-y-4">
            <h2 className="text-xl font-bold text-ink">{t("home.howTitle")}</h2>
            <ol className="grid gap-4 md:grid-cols-3">
              {[
                { icon: Mic, title: "home.step1Title", desc: "home.step1Desc" },
                { icon: ListOrdered, title: "home.step2Title", desc: "home.step2Desc" },
                { icon: Handshake, title: "home.step3Title", desc: "home.step3Desc" },
              ].map((s, i) => (
                <li key={s.title} className="rounded-2xl bg-surface-alt p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-extrabold text-on-brand">{i + 1}</span>
                    <s.icon className="h-5 w-5 text-leaf" aria-hidden />
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-ink">{t(s.title as TranslationKey)}</h3>
                  <p className="mt-1 text-ink-soft">{t(s.desc as TranslationKey)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Right panel: language */}
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
              <Languages className="h-5 w-5 text-leaf" aria-hidden />
              {t("nav.chooseLanguage")}
            </h2>
            <LanguageGrid />
          </Card>
        </aside>
      </div>

      {talking && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t("home.voiceTitle")}
          onKeyDown={(e) => e.key === "Escape" && setTalking(false)}
        >
          <div className="max-h-[95dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-bg p-3 sm:rounded-3xl sm:p-4">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setTalking(false)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-surface px-4 font-bold text-ink ring-1 ring-line"
              >
                <X className="h-5 w-5" aria-hidden /> {t("talk.end")}
              </button>
            </div>
            {/* Unmounting the assistant on close stops the mic and the voice. */}
            <Assistant autoListen startHandsFree />
          </div>
        </div>
      )}
    </div>
  );
}
