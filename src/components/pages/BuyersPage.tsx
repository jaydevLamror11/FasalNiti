"use client";

import React from "react";
import { ArrowRight, CheckCircle2, Handshake, ReceiptText, Truck } from "lucide-react";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import type { TranslationKey } from "@/lib/i18n";

const BENEFITS: { icon: typeof Handshake; title: TranslationKey; desc: TranslationKey }[] = [
  { icon: Handshake, title: "buyers.b1Title", desc: "buyers.b1Desc" },
  { icon: ReceiptText, title: "buyers.b2Title", desc: "buyers.b2Desc" },
  { icon: Truck, title: "buyers.b3Title", desc: "buyers.b3Desc" },
];

const WHO: TranslationKey[] = ["buyers.who1", "buyers.who2", "buyers.who3", "buyers.who4", "buyers.who5"];

export default function BuyersPage() {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      <PageHeader title={t("buyers.title")} sub={t("buyers.sub")} />

      <div className="grid gap-4 md:grid-cols-3">
        {BENEFITS.map((b) => (
          <Card key={b.title}>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-leaf-soft text-leaf">
              <b.icon className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="mt-3 text-xl font-bold text-ink">{t(b.title)}</h2>
            <p className="mt-1 text-ink-soft">{t(b.desc)}</p>
          </Card>
        ))}
      </div>

      <Card className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-ink">{t("buyers.whoTitle")}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {WHO.map((w) => (
              <li key={w} className="flex items-center gap-2 text-lg text-ink">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-leaf" aria-hidden /> {t(w)}
              </li>
            ))}
          </ul>
        </div>
        <ButtonLink href="/buyers/partner">
          {t("side.partner")} <ArrowRight className="h-5 w-5" aria-hidden />
        </ButtonLink>
      </Card>
    </div>
  );
}
