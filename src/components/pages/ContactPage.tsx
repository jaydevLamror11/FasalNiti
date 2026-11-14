"use client";

import React from "react";
import { Mail } from "lucide-react";
import MailtoForm from "@/components/MailtoForm";
import { Card, Container, PageHeader } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL } from "@/lib/data";

export default function ContactPage() {
  const { t } = useLanguage();
  return (
    <Container className="max-w-4xl space-y-8">
      <PageHeader title={t("contact.title")} sub={t("contact.sub")} />

      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="flex items-center gap-3 rounded-2xl border-2 border-line bg-surface p-4 hover:border-leaf"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-leaf-soft text-leaf">
          <Mail className="h-6 w-6" aria-hidden />
        </span>
        <span>
          <span className="block text-sm font-semibold text-ink-soft">{t("contact.emailUs")}</span>
          <span className="block break-all text-lg font-bold text-ink">{CONTACT_EMAIL}</span>
        </span>
      </a>

      <Card>
        <MailtoForm
          subject="FasalNiti: message from the website"
          fields={[
            { name: "role", label: "form.iam", type: "select", options: ["form.roleFarmer", "form.roleBuyer", "form.rolePartner"] },
            { name: "name", label: "form.name", required: true },
            { name: "phone", label: "form.phone", type: "tel" },
            { name: "city", label: "form.city" },
            { name: "message", label: "form.message", type: "textarea", required: true },
          ]}
        />
      </Card>
    </Container>
  );
}
