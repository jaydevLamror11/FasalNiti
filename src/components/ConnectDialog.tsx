"use client";

import React, { useState } from "react";
import { CheckCircle2, ShieldCheck, X } from "lucide-react";
import { Field, buttonStyles, inputStyles } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { connectBuyer, requestOtp, toIndianE164, type ConnectErrorCode, type LockedDeal } from "@/lib/connect";
import { formatRupees, type TranslationKey } from "@/lib/i18n";
import type { BuyerOption } from "@/types";

type Step = "phone" | "code" | "done";

/**
 * Official "Connect to buyer": phone → SMS code → server locks the deal.
 * Render only while open, so each attempt starts fresh.
 */
export default function ConnectDialog({
  buyer,
  quantity,
  onClose,
}: {
  buyer: BuyerOption & { offerId: string };
  quantity: number;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [step, setStep] = useState<Step>("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ConnectErrorCode | null>(null);
  const [result, setResult] = useState<{ deal: LockedDeal; duplicate: boolean } | null>(null);

  const phone = toIndianE164(phoneInput);

  const sendCode = async () => {
    if (!phone) {
      setError("invalid_phone");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await requestOtp(phone);
    setBusy(false);
    if (res.ok) {
      setCode("");
      setStep("code");
    } else {
      setError(res.error);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !/^\d{6}$/.test(code)) {
      setError("invalid_otp");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await connectBuyer({ offerId: buyer.offerId, quantityQuintals: quantity, farmerPhone: phone, otpCode: code });
    setBusy(false);
    if (res.ok) {
      setResult(res.data);
      setStep("done");
    } else {
      setError(res.error);
      if (res.error === "offer_unavailable" || res.error === "quantity_out_of_range") setStep("phone");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-title"
      onKeyDown={(e) => e.key === "Escape" && !busy && onClose()}
    >
      <div className="max-h-[92dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <h2 id="connect-title" className="text-xl font-extrabold text-ink">
            {step === "done" && result ? t("connect.successTitle", { buyer: result.deal.buyerName }) : t("connect.title", { buyer: buyer.name })}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t("calc.cancel")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-surface-alt disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {step === "phone" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendCode();
            }}
            className="space-y-4"
          >
            <Field label={t("connect.phoneLabel")} help={t("connect.phoneHelp")}>
              <div className="flex items-stretch gap-2">
                <span className="flex min-h-12 items-center rounded-xl border-2 border-line bg-surface-alt px-3 font-bold text-ink">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  autoFocus
                  maxLength={14}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="98765 43210"
                  className={`${inputStyles} text-lg font-bold tracking-wide`}
                />
              </div>
            </Field>
            <ErrorText code={error} />
            <button type="submit" disabled={busy} className={`${buttonStyles.primary} w-full disabled:opacity-60`}>
              {busy ? t("connect.wait") : t("connect.sendCode")}
            </button>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={confirm} className="space-y-4">
            <p className="text-ink-soft">{t("connect.codeSentTo", { phone: phone ?? "" })}</p>
            <Field label={t("connect.codeLabel")}>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className={`${inputStyles} text-center text-2xl font-extrabold tracking-[0.5em]`}
              />
            </Field>
            <ErrorText code={error} />
            <button type="submit" disabled={busy || code.length !== 6} className={`${buttonStyles.primary} w-full disabled:opacity-60`}>
              <ShieldCheck className="h-5 w-5" aria-hidden />
              {busy ? t("connect.wait") : t("connect.confirm")}
            </button>
            <div className="flex flex-wrap justify-between gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep("phone");
                  setError(null);
                }}
                className="min-h-11 font-semibold text-leaf"
              >
                {t("connect.changeNumber")}
              </button>
              <button type="button" disabled={busy} onClick={() => void sendCode()} className="min-h-11 font-semibold text-leaf">
                {t("connect.resend")}
              </button>
            </div>
          </form>
        )}

        {step === "done" && result && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl bg-leaf-soft p-4">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-leaf" aria-hidden />
              <p className="font-semibold text-ink">{result.duplicate ? t("connect.duplicate") : t("connect.successNext")}</p>
            </div>
            <dl className="space-y-2">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">{t("connect.lockedPrice")}</dt>
                <dd className="font-bold tabular-nums text-ink">
                  {formatRupees(result.deal.quotedPrice)} / {t("common.qtl")}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">{t("calc.qty")}</dt>
                <dd className="font-bold tabular-nums text-ink">{result.deal.quantityQuintals}</dd>
              </div>
              <div className="flex items-end justify-between gap-3 border-t border-line pt-3">
                <dt className="font-bold text-ink">{t("common.inHand")}</dt>
                <dd className="text-2xl font-extrabold tabular-nums text-ink">{formatRupees(result.deal.netInHand)}</dd>
              </div>
              <div className="flex justify-between gap-3 text-sm">
                <dt className="text-ink-soft">{t("connect.reference")}</dt>
                <dd className="font-mono text-ink">{result.deal.id.slice(0, 8).toUpperCase()}</dd>
              </div>
            </dl>
            <button type="button" onClick={onClose} className={`${buttonStyles.primary} w-full`}>
              {t("connect.done")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ErrorText({ code }: { code: ConnectErrorCode | null }) {
  const { t } = useLanguage();
  if (!code) return null;
  return (
    <p role="alert" className="rounded-xl bg-loss/10 p-3 font-semibold text-loss">
      {t(`err.${code}` as TranslationKey)}
    </p>
  );
}
