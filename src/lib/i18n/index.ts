import { en, type Dictionary, type TranslationKey } from "./en";
import { hi } from "./hi";
import { pa } from "./pa";
import { bn } from "./bn";
import { mr } from "./mr";
import { ta } from "./ta";
import { te } from "./te";
import { kn } from "./kn";

export type { TranslationKey };

/** Supported languages: major languages of north, east, west and south India. */
export const LANGUAGES = [
  { code: "en", native: "English", english: "English", speech: "en-IN" },
  { code: "hi", native: "हिन्दी", english: "Hindi", speech: "hi-IN" },
  { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi", speech: "pa-IN" },
  { code: "bn", native: "বাংলা", english: "Bengali", speech: "bn-IN" },
  { code: "mr", native: "मराठी", english: "Marathi", speech: "mr-IN" },
  { code: "ta", native: "தமிழ்", english: "Tamil", speech: "ta-IN" },
  { code: "te", native: "తెలుగు", english: "Telugu", speech: "te-IN" },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", speech: "kn-IN" },
] as const;

export type Language = (typeof LANGUAGES)[number]["code"];

export const DEFAULT_LANGUAGE: Language = "en";

const dictionaries: Record<Language, Dictionary> = { en, hi, pa, bn, mr, ta, te, kn };

/** The same string in every language, e.g. all names for "crop.wheat". */
export function allTranslations(key: TranslationKey): string[] {
  return Object.values(dictionaries).map((d) => d[key] || en[key]);
}

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((l) => l.code === value);
}

export function speechLangFor(language: Language): string {
  return LANGUAGES.find((l) => l.code === language)?.speech ?? "en-IN";
}

/** Look up a string, falling back to English, and fill in {placeholders}. */
export function translate(
  language: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  let text = dictionaries[language]?.[key] || en[key] || key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

/** Indian rupee formatting with Indian digit grouping, e.g. ₹46,300 or ₹1,25,000. */
export function formatRupees(amount: number): string {
  const sign = amount < 0 ? "−" : "";
  return `${sign}₹${Math.round(Math.abs(amount)).toLocaleString("en-IN")}`;
}
