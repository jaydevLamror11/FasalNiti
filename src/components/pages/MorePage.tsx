"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Languages, Mail, Moon, Sun } from "lucide-react";
import { LanguageGrid } from "@/components/LanguagePicker";
import { MORE_GROUPS } from "@/components/shell/nav";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { CONTACT_EMAIL } from "@/lib/data";

/** Everything that isn't one of the five main tabs: grouped lists, language and settings. */
export default function MorePage() {
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const row = "flex min-h-[3.75rem] items-center gap-4 px-4 text-left transition-colors hover:bg-surface-alt";

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="font-display text-[2rem] font-bold leading-tight text-ink">{t("tab.more")}</h1>

      <section aria-labelledby="lang-h" className="space-y-3">
        <h2 id="lang-h" className="flex items-center gap-2 font-display text-xl font-bold text-ink">
          <Languages className="h-5 w-5 text-brand" aria-hidden /> {t("nav.chooseLanguage")}
        </h2>
        <LanguageGrid />
      </section>

      {MORE_GROUPS.map((g) => (
        <section key={g.title} aria-labelledby={`g-${g.title}`} className="space-y-3">
          <h2 id={`g-${g.title}`} className="font-display text-xl font-bold text-ink">
            {t(g.title)}
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-[1.5rem] border border-line bg-surface">
            {g.items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={row}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-brand">
                    <item.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 text-[1.05rem] font-semibold text-ink">{t(item.label)}</span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-ink-soft" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="divide-y divide-line overflow-hidden rounded-[1.5rem] border border-line bg-surface">
        <button type="button" onClick={toggleTheme} className={`${row} w-full`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-brand">
            {theme === "dark" ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
          </span>
          <span className="flex-1 text-[1.05rem] font-semibold text-ink">{t("nav.theme")}</span>
        </button>
        <a href={`mailto:${CONTACT_EMAIL}`} className={row}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-brand">
            <Mail className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate text-[1.05rem] font-semibold text-ink">{CONTACT_EMAIL}</span>
        </a>
      </section>

      <p className="text-center text-sm text-ink-soft">
        © 2026 FasalNiti. {t("footer.rights")} {t("footer.made")}
      </p>
    </div>
  );
}
