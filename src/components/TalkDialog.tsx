"use client";

import React from "react";
import { X } from "lucide-react";
import Assistant from "@/components/Assistant";
import { useLanguage } from "@/context/LanguageContext";

/** Full-screen voice conversation (bottom sheet on phones). Unmounting stops the mic and the voice. */
export default function TalkDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("home.voiceTitle")}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="max-h-[95dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-bg p-3 sm:rounded-3xl sm:p-4">
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-surface px-4 font-bold text-ink ring-1 ring-line"
          >
            <X className="h-5 w-5" aria-hidden /> {t("talk.end")}
          </button>
        </div>
        <Assistant autoListen startHandsFree />
      </div>
    </div>
  );
}
