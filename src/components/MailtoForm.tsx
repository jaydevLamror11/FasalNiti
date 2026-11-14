"use client";

import React, { useState } from "react";
import { Send } from "lucide-react";
import { Field, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL } from "@/lib/data";
import { translate, type TranslationKey } from "@/lib/i18n";

export interface MailtoField {
  name: string;
  label: TranslationKey;
  type?: "text" | "tel" | "number" | "date" | "textarea" | "select";
  required?: boolean;
  options?: TranslationKey[];
}

/**
 * The site is a static export with no backend, so forms open the visitor's
 * email app with the message pre-filled and addressed to FasalNiti.
 * Labels in the email are in English so the team can always read them.
 */
export default function MailtoForm({
  subject,
  fields,
  extra = [],
}: {
  subject: string;
  fields: MailtoField[];
  /** Extra lines (in English) appended to the email, e.g. the numbers the farmer worked out. */
  extra?: string[];
}) {
  const { t } = useLanguage();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.type === "select" && f.options ? f.options[0] : ""]))
  );
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = fields
      .map((f) => {
        const raw = values[f.name]?.trim() ?? "";
        const value = f.type === "select" ? translate("en", raw as TranslationKey) : raw;
        return `${translate("en", f.label)}: ${value}`;
      })
      .concat(extra.length ? ["", ...extra] : [])
      .join("\n");
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => {
          const common = {
            id: `f-${f.name}`,
            required: f.required,
            value: values[f.name],
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
              setValues((v) => ({ ...v, [f.name]: e.target.value })),
          };
          return (
            <div key={f.name} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
              <Field label={t(f.label)}>
                {f.type === "textarea" ? (
                  <textarea {...common} rows={4} className={`${inputStyles} py-2`} />
                ) : f.type === "select" ? (
                  <select {...common} className={inputStyles}>
                    {f.options?.map((o) => (
                      <option key={o} value={o}>
                        {t(o)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    {...common}
                    type={f.type ?? "text"}
                    inputMode={f.type === "tel" ? "tel" : f.type === "number" ? "numeric" : undefined}
                    min={f.type === "number" ? 0 : undefined}
                    className={inputStyles}
                  />
                )}
              </Field>
            </div>
          );
        })}
      </div>
      <button type="submit" className={`${buttonStyles.primary} w-full sm:w-auto`}>
        <Send className="h-5 w-5" aria-hidden /> {t("form.send")}
      </button>
      {sent && (
        <p role="status" className="rounded-xl bg-leaf-soft p-3 font-semibold text-ink">
          {t("form.sentNote")}
        </p>
      )}
    </form>
  );
}
