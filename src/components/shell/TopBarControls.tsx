"use client";

import React, { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import Sheet from "@/components/Sheet";
import { useLanguage } from "@/context/LanguageContext";
import { LANGUAGES, isLanguage, type Language } from "@/lib/i18n";
import { INDIA_STATES } from "@/lib/indiaStates";
import { useMandiPrices } from "@/lib/mandiApi";
import { placeStore, usePlace } from "@/lib/placeStore";
import { useSale } from "@/lib/saleStore";

const REGIONAL_KEY = "fasalniti_lang_regional";
/** Short native labels for the top-bar toggle (the brief's "हिं / EN"); the full name is read out. */
const SHORT: Partial<Record<Language, string>> = { hi: "हिं", pa: "ਪੰ", bn: "বাং", mr: "मरा", ta: "தமி", te: "తెలు", kn: "ಕನ್ನ" };

/**
 * "Your language ⇄ English" in one tap. The left side is Hindi, or the farmer's last-used Indian
 * language (so Punjabi, Tamil… users get their own language here too). All 8 are on the More page.
 */
export function QuickLang() {
  const { language, setLanguage, t } = useLanguage();
  const [saved, setSaved] = useState<Language>("hi");
  useEffect(() => {
    try {
      if (language !== "en") {
        localStorage.setItem(REGIONAL_KEY, language);
        return;
      }
      const s = localStorage.getItem(REGIONAL_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      if (isLanguage(s) && s !== "en") setSaved(s);
    } catch {
      // storage unavailable: Hindi stays the default
    }
  }, [language]);
  const regional = language !== "en" ? language : saved;
  const native = LANGUAGES.find((l) => l.code === regional)?.native ?? "हिन्दी";
  const short = SHORT[regional] ?? native;
  const seg = (on: boolean) =>
    `flex h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-[0.95rem] font-bold transition-colors ${on ? "bg-brand text-on-brand" : "text-ink-soft"}`;
  return (
    <div role="group" aria-label={t("nav.language")} className="flex h-[3.25rem] shrink-0 items-center rounded-full bg-surface p-1 ring-1 ring-line">
      <button type="button" lang={regional} aria-label={native} aria-pressed={language === regional} onClick={() => setLanguage(regional)} className={seg(language === regional)}>
        {short}
      </button>
      <button type="button" lang="en" aria-label="English" aria-pressed={language === "en"} onClick={() => setLanguage("en")} className={seg(language === "en")}>
        EN
      </button>
    </div>
  );
}

/** Location pill: shows the farmer's district (or state) and opens the area chooser. */
export function PlacePill() {
  const { t } = useLanguage();
  const place = usePlace();
  const [open, setOpen] = useState(false);
  const label = place.district || place.state || t("place.title");
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={place.state ? `${t("place.title")}: ${label}` : t("place.choose")}
        className="flex h-[3.25rem] min-w-0 max-w-[11rem] items-center gap-1.5 rounded-full bg-surface pl-2.5 pr-3 font-semibold text-ink ring-1 ring-line sm:max-w-[13rem]"
      >
        <MapPin className="h-[1.15rem] w-[1.15rem] shrink-0 text-loss" aria-hidden />
        <span className="truncate text-[0.95rem]">{label}</span>
      </button>
      {open && <PlaceSheet onClose={() => setOpen(false)} />}
    </>
  );
}

export function PlaceSheet({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  const place = usePlace();
  const sale = useSale();
  const [draft, setDraft] = useState(place);
  // States and districts exactly as AGMARKNET names them (so prices match); all of India until data arrives.
  const all = useMandiPrices({ commodity: sale.crop });
  const reported = all.status === "ok" ? (all.data.summary?.options.states ?? []) : [];
  const states = reported.length ? reported : [...INDIA_STATES];
  const inState = useMandiPrices({ commodity: sale.crop, state: draft.state || undefined });
  const districts = draft.state && inState.status === "ok" ? (inState.data.summary?.options.districts ?? []) : [];
  const select =
    "min-h-[3.25rem] w-full rounded-2xl border-2 border-line bg-surface px-4 text-lg font-semibold text-ink outline-none focus:border-brand";

  return (
    <Sheet title={t("place.title")} onClose={onClose}>
      <p className="mb-4 text-ink-soft">{t("place.sub")}</p>
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="block font-semibold text-ink">{t("dash.state")}</span>
          <select value={draft.state} onChange={(e) => setDraft({ state: e.target.value, district: "" })} className={select}>
            <option value="">{t("place.choose")}</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        {districts.length > 0 && (
          <label className="block space-y-1.5">
            <span className="block font-semibold text-ink">{t("dash.district")}</span>
            <select value={draft.district} onChange={(e) => setDraft({ ...draft, district: e.target.value })} className={select}>
              <option value="">{t("dash.anyDistrict")}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          onClick={() => {
            placeStore.set(draft);
            onClose();
          }}
          className="press-brand flex min-h-14 w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-on-brand"
        >
          {t("place.done")}
        </button>
      </div>
    </Sheet>
  );
}
