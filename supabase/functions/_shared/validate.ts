/** Input validation shared by the Edge Functions. */

/** Normalise an Indian mobile number to E.164 (+91XXXXXXXXXX), or null if invalid. */
export function normaliseIndianPhone(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let digits = input.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function isOtpCode(value: unknown): value is string {
  return typeof value === "string" && /^\d{6}$/.test(value);
}

export const MAX_QUANTITY_QUINTALS = 100_000;

/** Positive quantity with at most 2 decimals. */
export function isQuantity(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= MAX_QUANTITY_QUINTALS &&
    Math.round(value * 100) === value * 100
  );
}
