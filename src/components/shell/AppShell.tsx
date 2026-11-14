"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, Moon, Sun } from "lucide-react";
import Logo from "@/components/Logo";
import LanguagePicker from "@/components/LanguagePicker";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { CONTACT_EMAIL } from "@/lib/data";
import { NAV, activeTabFor, normalisePath } from "./nav";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const pathname = normalisePath(usePathname());
  const activeTab = activeTabFor(pathname);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top bar */}
      <header className="no-print sticky top-0 z-40 border-b border-line bg-surface">
        <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="FasalNiti" className="shrink-0">
            <Logo />
          </Link>

          {/* Desktop tabs */}
          <nav className="ml-4 hidden h-full items-stretch gap-1 lg:flex" aria-label="Main">
            {NAV.map((tab) => {
              const active = tab.id === activeTab.id;
              return (
                <Link
                  key={tab.id}
                  href={tab.items[0].href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 border-b-[3px] px-3 font-semibold transition-colors ${
                    active ? "border-leaf text-ink" : "border-transparent text-ink-soft hover:text-ink"
                  }`}
                >
                  <tab.icon className="h-5 w-5" aria-hidden />
                  {t(tab.label)}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <LanguagePicker />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t("nav.theme")}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-ink hover:border-leaf"
            >
              {theme === "dark" ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>

        {/* Mobile: tabs, then the active tab's sub-pages as chips */}
        <div className="border-t border-line lg:hidden">
          <nav className="flex overflow-x-auto" aria-label="Main">
            {NAV.map((tab) => {
              const active = tab.id === activeTab.id;
              return (
                <Link
                  key={tab.id}
                  href={tab.items[0].href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap border-b-[3px] px-4 text-sm font-bold ${
                    active ? "border-leaf text-ink" : "border-transparent text-ink-soft"
                  }`}
                >
                  <tab.icon className="h-4 w-4" aria-hidden />
                  {t(tab.label)}
                </Link>
              );
            })}
          </nav>
          <nav className="flex gap-2 overflow-x-auto bg-bg px-4 py-2" aria-label={t(activeTab.label)}>
            {activeTab.items.map((item) => {
              const active = item.href === pathname;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${
                    active ? "bg-brand text-on-brand" : "bg-surface text-ink ring-1 ring-line"
                  }`}
                >
                  <item.icon className="h-4 w-4" aria-hidden />
                  {t(item.label)}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="no-print sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-line bg-surface px-3 py-5 lg:block">
          <p className="mb-2 px-3 text-sm font-semibold text-ink-soft">{t(activeTab.label)}</p>
          <nav aria-label={t(activeTab.label)}>
            <ul className="space-y-1">
              {activeTab.items.map((item) => {
                const active = item.href === pathname;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition-colors ${
                        active ? "bg-leaf-soft text-ink" : "text-ink-soft hover:bg-surface-alt hover:text-ink"
                      }`}
                    >
                      <item.icon className={`h-5 w-5 ${active ? "text-leaf" : ""}`} aria-hidden />
                      {t(item.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
          <footer className="no-print flex flex-col gap-1 border-t border-line px-4 py-4 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>
              © 2026 FasalNiti. {t("footer.rights")} {t("footer.made")}
            </span>
            <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex items-center gap-1.5 font-semibold text-leaf hover:underline">
              <Mail className="h-4 w-4" aria-hidden /> {CONTACT_EMAIL}
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
