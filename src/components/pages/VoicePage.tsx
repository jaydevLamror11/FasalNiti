"use client";

import React from "react";
import { PhoneCall } from "lucide-react";
import Assistant from "@/components/Assistant";
import { PageHeader } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Ask by voice: the live FasalNiti assistant — natural Indian voice (Sarvam), speech recognition,
 * and answers grounded in the farmer's real comparison and official mandi prices. The common
 * questions are one-tap buttons inside the assistant.
 */
export default function VoicePage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t("voice.title")} sub={t("voice.sub")} />
      <Assistant />
      <div className="flex items-start gap-3 rounded-2xl bg-gold-soft p-4 ring-1 ring-line">
        <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden />
        <p className="font-semibold text-ink">{t("voice.phoneSoon")}</p>
      </div>
    </div>
  );
}
