"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { LANGUAGES } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";

/** Grid of all languages, shown in their own script. */
export function LanguageGrid({ onPick }: { onPick?: () => void }) {
  const { language, setLanguage } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-2">
      {LANGUAGES.map((l) => {
        const active = l.code === language;
        return (
          <button
            key={l.code}
            type="button"
            lang={l.code}
            aria-pressed={active}
            onClick={() => {
              setLanguage(l.code);
              onPick?.();
            }}
            className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
              active
                ? "border-leaf bg-leaf-soft text-ink"
                : "border-line bg-surface text-ink hover:border-leaf"
            }`}
          >
            <span className="flex flex-col leading-tight">
              <span className="text-base font-semibold">{l.native}</span>
              {l.code !== "en" && <span className="text-xs text-ink-soft">{l.english}</span>}
            </span>
            {active && <Check className="h-4 w-4 shrink-0 text-leaf" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

/** Compact button in the navbar that opens the language grid. */
export default function LanguagePicker() {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("nav.chooseLanguage")}
        className="flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-ink hover:border-leaf"
      >
        <Languages className="h-4 w-4 text-leaf" aria-hidden />
        <span lang={current.code}>{current.native}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-3 shadow-xl">
          <p className="mb-2 px-1 text-sm font-semibold text-ink-soft">{t("nav.chooseLanguage")}</p>
          <LanguageGrid onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
