"use client";

import React from "react";
import MailtoForm from "@/components/MailtoForm";
import { Card, PageHeader } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";

export default function PartnerPage() {
  const { t } = useLanguage();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t("buyers.formTitle")} sub={t("buyers.formSub")} />
      <Card>
        <MailtoForm
          subject="FasalNiti: buyer partnership enquiry"
          fields={[
            { name: "name", label: "form.name", required: true },
            { name: "company", label: "form.company", required: true },
            { name: "phone", label: "form.phone", type: "tel", required: true },
            { name: "city", label: "form.city" },
            { name: "crops", label: "form.crops", required: true },
            { name: "volume", label: "form.volume", type: "number" },
            { name: "message", label: "form.message", type: "textarea" },
          ]}
        />
      </Card>
    </div>
  );
}
