"use client";

import React from "react";
import { Languages, Mail, ReceiptText, ShieldCheck, Sprout, UserRound } from "lucide-react";
import { Card, Container, PageHeader } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL, FOUNDER_NAME } from "@/lib/data";
import type { TranslationKey } from "@/lib/i18n";

const VALUES: { icon: typeof Sprout; title: TranslationKey; desc: TranslationKey }[] = [
  { icon: ReceiptText, title: "about.v1Title", desc: "about.v1Desc" },
  { icon: ShieldCheck, title: "about.v2Title", desc: "about.v2Desc" },
  { icon: Languages, title: "about.v3Title", desc: "about.v3Desc" },
];

export default function AboutPage() {
  const { t } = useLanguage();
  return (
    <Container className="max-w-4xl space-y-12">
      <div className="space-y-4">
        <PageHeader title={t("about.title")} />
        <div className="space-y-4 text-lg text-ink">
          <p>{t("about.p1")}</p>
          <p>{t("about.p2")}</p>
        </div>
      </div>

      <div className="rounded-3xl bg-brand p-6 text-on-brand sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide opacity-80">{t("about.missionTitle")}</p>
        <p className="mt-2 text-2xl font-extrabold sm:text-3xl">{t("about.mission")}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold text-ink">{t("about.valuesTitle")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {VALUES.map((v) => (
            <Card key={v.title}>
              <v.icon className="h-7 w-7 text-leaf" aria-hidden />
              <h3 className="mt-3 text-lg font-bold text-ink">{t(v.title)}</h3>
              <p className="mt-1 text-ink-soft">{t(v.desc)}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold text-ink">{t("about.founderTitle")}</h2>
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-leaf-soft text-leaf">
            <UserRound className="h-8 w-8" aria-hidden />
          </span>
          <div>
            <p className="text-xl font-extrabold text-ink">{FOUNDER_NAME}</p>
            <p className="text-ink-soft">{t("about.founderRole")}</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-leaf hover:underline"
            >
              <Mail className="h-4 w-4" aria-hidden /> {CONTACT_EMAIL}
            </a>
          </div>
        </Card>
      </section>
    </Container>
  );
}
