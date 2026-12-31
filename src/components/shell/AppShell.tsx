"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, Mic } from "lucide-react";
import Logo from "@/components/Logo";
import TalkDialog from "@/components/TalkDialog";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL } from "@/lib/data";
import { PlacePill, QuickLang } from "./TopBarControls";
import { TABS, activeTab } from "./nav";

/**
 * App frame, phone first: a slim top bar (logo, area, language, voice) and a bottom tab bar with the
 * five main places. On wide screens the tabs move into the top bar.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const active = activeTab(usePathname());
  const [talking, setTalking] = useState(false);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only z-50 rounded-xl bg-brand px-4 py-3 font-bold text-on-brand focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        {t("nav.skip")}
      </a>

      <header className="no-print sticky top-0 z-40 border-b border-line bg-bg/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-bg/85">
        <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Link href="/" aria-label="FasalNiti" className="shrink-0 rounded-xl">
            <Logo compact />
          </Link>

          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label={t("nav.menu")}>
            {TABS.map((tab) => {
              const on = active === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold transition-colors ${
                    on ? "bg-brand text-on-brand" : "text-ink-soft hover:bg-surface-alt hover:text-ink"
                  }`}
                >
                  <tab.icon className="h-[1.1rem] w-[1.1rem]" aria-hidden />
                  {t(tab.label)}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
            <PlacePill />
            <QuickLang />
            <button
              type="button"
              onClick={() => setTalking(true)}
              aria-label={t("dash.talk")}
              className="press-brand flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center rounded-full bg-brand text-on-brand"
            >
              <Mic className="h-[1.35rem] w-[1.35rem]" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-32 pt-4 sm:px-6 lg:pb-16 lg:pt-8">
        {children}
      </main>

      <footer className="no-print mx-auto hidden max-w-6xl items-center justify-between gap-4 border-t border-line px-6 py-5 text-sm text-ink-soft lg:flex">
        <span>
          © 2026 FasalNiti. {t("footer.rights")} {t("footer.made")}
        </span>
        <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
          <Mail className="h-4 w-4" aria-hidden /> {CONTACT_EMAIL}
        </a>
      </footer>

      {/* Phone tab bar */}
      <nav
        aria-label={t("nav.menu")}
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid h-[4.4rem] max-w-lg grid-cols-5">
          {TABS.map((tab) => {
            const on = active === tab.href;
            return (
              <li key={tab.href}>
                <Link href={tab.href} aria-current={on ? "page" : undefined} className="flex h-full flex-col items-center justify-center gap-1">
                  <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${on ? "bg-brand text-on-brand" : "text-ink-soft"}`}>
                    <tab.icon className="h-[1.35rem] w-[1.35rem]" aria-hidden />
                  </span>
                  <span className={`max-w-full truncate px-1 text-[0.8rem] leading-none ${on ? "font-bold text-ink" : "font-semibold text-ink-soft"}`}>
                    {t(tab.label)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {talking && <TalkDialog onClose={() => setTalking(false)} />}
    </div>
  );
}
