"use client";

import React from "react";
import { Card, Container, PageHeader } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL } from "@/lib/data";
import type { TranslationKey } from "@/lib/i18n";

const POINTS = [1, 2, 3, 4, 5] as const;

export default function PrivacyPage() {
  const { t } = useLanguage();
  // Word order differs by language, so put the email link where {email} sits in the sentence.
  const [before, after = ""] = t("privacy.contact").split("{email}");
  return (
    <Container className="max-w-3xl space-y-8">
      <PageHeader title={t("privacy.title")} sub={t("privacy.sub")} />
      <ol className="space-y-4">
        {POINTS.map((n) => (
          <li key={n}>
            <Card>
              <h2 className="text-xl font-bold text-ink">
                {n}. {t(`privacy.p${n}Title` as TranslationKey)}
              </h2>
              <p className="mt-1 text-lg text-ink-soft">{t(`privacy.p${n}` as TranslationKey)}</p>
            </Card>
          </li>
        ))}
      </ol>
      <p className="text-lg text-ink">
        {before}
        <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-semibold text-leaf hover:underline">
          {CONTACT_EMAIL}
        </a>
        {after}
      </p>
    </Container>
  );
}
