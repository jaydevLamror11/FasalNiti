"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, Info } from "lucide-react";

/** Shared building blocks so every page looks the same. */

export function PageHeader({ title, sub, help, helpLabel }: { title: string; sub?: string; help?: string; helpLabel?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
      {(sub || help) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-soft">
          {sub && <span>{sub}</span>}
          {help && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="inline-flex min-h-9 items-center gap-1 font-semibold text-leaf"
            >
              <Info className="h-4 w-4" aria-hidden />
              {helpLabel}
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          )}
        </p>
      )}
      {help && open && <p className="max-w-3xl rounded-xl bg-leaf-soft p-3 text-ink">{help}</p>}
    </div>
  );
}

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`w-full ${className}`}>{children}</div>;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6 ${className}`}>{children}</div>;
}

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-bold transition-colors";

export const buttonStyles = {
  primary: `${buttonBase} bg-brand text-on-brand hover:bg-brand-hover`,
  secondary: `${buttonBase} border-2 border-line bg-surface text-ink hover:border-leaf`,
};

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: React.ReactNode;
  variant?: keyof typeof buttonStyles;
}) {
  return (
    <Link href={href} className={buttonStyles[variant]}>
      {children}
    </Link>
  );
}

export const inputStyles =
  "w-full min-h-12 rounded-xl border-2 border-line bg-surface px-3 text-base text-ink outline-none focus:border-leaf";

export function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block font-semibold text-ink">{label}</span>
      {children}
      {help && <span className="block text-sm text-ink-soft">{help}</span>}
    </label>
  );
}
