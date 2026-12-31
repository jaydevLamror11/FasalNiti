/**
 * AGMARKNET daily mandi prices via the official Open Government Data API (data.gov.in).
 *
 * Dataset:   "Current Daily Price of Various Commodities from Various Markets (Mandi)"
 * Publisher: Directorate of Marketing and Inspection (DMI), Ministry of Agriculture and Farmers Welfare
 * Licence:   Government Open Data License – India
 * Page:      https://www.data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi
 *
 * Schema verified against a live authorised response (12 Nov 2026):
 *   fields: state, district, market, commodity, variety, grade (keyword),
 *           arrival_date ("DD/MM/YYYY" string, typed "date"),
 *           min_price, max_price, modal_price (double)
 *   envelope: status "ok", total, count, limit, offset, updated_date (ISO), records[]
 * The dataset holds the CURRENT day's reports only (daily granularity), filled in as
 * mandis report. AGMARKNET publishes prices in ₹ per quintal; values are additionally
 * sanity-checked per crop below so a unit or entry error is rejected, never converted.
 *
 * This file is plain TypeScript (no Deno or Node globals) so it runs in the Supabase
 * Edge Function, the local dev route, and Node tests.
 */

export const AGMARKNET_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
export const AGMARKNET_API_URL = `https://api.data.gov.in/resource/${AGMARKNET_RESOURCE_ID}`;
export const AGMARKNET_SOURCE = {
  name: "AGMARKNET (Directorate of Marketing and Inspection, Govt. of India)",
  via: "data.gov.in",
  url: "https://www.data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi",
  licence: "Government Open Data License – India",
  unit: "₹ per quintal",
} as const;

export type CropKey = "wheat" | "paddy" | "mustard" | "bajra" | "maize" | "cotton" | "chana";
export const CROP_KEYS: CropKey[] = ["wheat", "paddy", "mustard", "bajra", "maize", "cotton", "chana"];

/**
 * Exact AGMARKNET commodity names for FasalNiti crops.
 * Verified in live data: Wheat, Paddy(Common), Paddy(Fine/Superfine/Grade A), Maize, Cotton,
 * Bajra(Pearl Millet/Cumbu), Bengal Gram(Gram)(Whole).
 * NOT yet seen in live data: "Mustard" — if AGMARKNET uses a different name, mustard simply
 * shows "no reports" (never a made-up price) until this list is corrected.
 */
export const CROP_COMMODITIES: Record<CropKey, string[]> = {
  wheat: ["Wheat"],
  paddy: ["Paddy(Common)", "Paddy(Fine/Superfine/Grade A)"],
  mustard: ["Mustard"],
  bajra: ["Bajra(Pearl Millet/Cumbu)"],
  maize: ["Maize"],
  cotton: ["Cotton"],
  chana: ["Bengal Gram(Gram)(Whole)"],
};

const COMMODITY_TO_CROP = new Map<string, CropKey>(
  CROP_KEYS.flatMap((crop) => CROP_COMMODITIES[crop].map((c) => [c.toLowerCase(), crop] as const))
);

/**
 * Every AGMARKNET commodity is supported. A commodity key is either one of FasalNiti's
 * 7 core crops (which can group several AGMARKNET names, e.g. both paddy types) or
 * "agm:<exact AGMARKNET commodity name>" for everything else (e.g. "agm:Onion").
 */
export type CommodityKey = string;
const AGM_PREFIX = "agm:";

export function isCropKey(key: unknown): key is CropKey {
  return typeof key === "string" && (CROP_KEYS as string[]).includes(key);
}

export function isCommodityKey(key: unknown): key is CommodityKey {
  if (isCropKey(key)) return true;
  if (typeof key !== "string" || !key.startsWith(AGM_PREFIX)) return false;
  const name = key.slice(AGM_PREFIX.length);
  return name.trim().length > 0 && name.length <= 120 && name === name.trim();
}

/** The commodity key for an AGMARKNET commodity name. */
export function commodityKeyForName(name: string): CommodityKey {
  return cropForCommodity(name) ?? `${AGM_PREFIX}${name.trim()}`;
}

/** The exact AGMARKNET commodity names a key covers. */
export function agmarknetNamesForKey(key: CommodityKey): string[] {
  if (isCropKey(key)) return CROP_COMMODITIES[key];
  if (isCommodityKey(key)) return [key.slice(AGM_PREFIX.length)];
  return [];
}

/** Government name to show for a non-core commodity (core crops are translated by the app). */
export function agmarknetLabel(key: CommodityKey): string {
  return isCropKey(key) ? CROP_COMMODITIES[key][0] : key.startsWith(AGM_PREFIX) ? key.slice(AGM_PREFIX.length) : key;
}

/**
 * Plausible wholesale range in ₹ per quintal for the core crops. Anything outside is treated
 * as an entry or unit error and excluded (and counted), never "fixed". Other commodities are
 * checked against their own reports instead (see normalizeRecords).
 */
export const PRICE_BOUNDS: Record<CropKey, [number, number]> = {
  wheat: [1000, 7000],
  paddy: [1000, 7000],
  mustard: [2500, 15000],
  bajra: [800, 7000],
  maize: [800, 6000],
  cotton: [3000, 15000],
  chana: [2500, 15000],
};

export interface MandiQuote {
  /** Commodity key (core crop or "agm:<name>"). */
  key: CommodityKey;
  /** Core FasalNiti crop, or null for other commodities. */
  crop: CropKey | null;
  /** Exact AGMARKNET commodity name. */
  commodity: string;
  variety: string;
  grade: string;
  state: string;
  district: string;
  market: string;
  /** YYYY-MM-DD */
  arrivalDate: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
}

/** Upper sanity limit for any commodity (₹ 10 lakh per quintal). */
export const MAX_PRICE = 1_000_000;

export type RejectReason = "missing_field" | "bad_date" | "bad_price" | "price_order" | "out_of_range" | "outlier";

// ---------------------------------------------------------------------------
// Parsing and validation
// ---------------------------------------------------------------------------

/** "12/11/2026" (DD/MM/YYYY) → "2026-11-12". Rejects impossible dates. */
export function parseArrivalDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const day = Number(dd);
  const month = Number(mm);
  const year = Number(yyyy);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${yyyy}-${mm}-${dd}`;
}

/** Price must be a positive finite number (numeric strings are accepted). Missing is NOT zero. */
export function parsePrice(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** Map an AGMARKNET commodity name to a FasalNiti crop (or null if we don't cover it). */
export function cropForCommodity(commodity: unknown): CropKey | null {
  return typeof commodity === "string" ? COMMODITY_TO_CROP.get(commodity.trim().toLowerCase()) ?? null : null;
}

export function normalizeRecord(raw: unknown): { quote: MandiQuote } | { reject: RejectReason } {
  if (!raw || typeof raw !== "object") return { reject: "missing_field" };
  const r = raw as Record<string, unknown>;
  const crop = cropForCommodity(r.commodity);

  const state = text(r.state);
  const district = text(r.district);
  const market = text(r.market);
  const commodity = text(r.commodity);
  if (!state || !district || !market || !commodity) return { reject: "missing_field" };

  const arrivalDate = parseArrivalDate(r.arrival_date);
  if (!arrivalDate) return { reject: "bad_date" };

  const minPrice = parsePrice(r.min_price);
  const maxPrice = parsePrice(r.max_price);
  const modalPrice = parsePrice(r.modal_price);
  if (minPrice === null || maxPrice === null || modalPrice === null) return { reject: "bad_price" };
  if (!(minPrice <= modalPrice && modalPrice <= maxPrice)) return { reject: "price_order" };

  if (maxPrice > MAX_PRICE) return { reject: "out_of_range" };
  if (crop) {
    const [low, high] = PRICE_BOUNDS[crop];
    if (modalPrice < low || modalPrice > high || minPrice < low * 0.5 || maxPrice > high * 1.5) return { reject: "out_of_range" };
  }

  return {
    quote: {
      key: commodityKeyForName(commodity),
      crop,
      commodity,
      variety: text(r.variety) ?? "—",
      grade: text(r.grade) ?? "—",
      state,
      district,
      market,
      arrivalDate,
      minPrice,
      maxPrice,
      modalPrice,
    },
  };
}

export function quoteKey(q: Pick<MandiQuote, "state" | "district" | "market" | "commodity" | "variety" | "grade" | "arrivalDate">) {
  return [q.state, q.district, q.market, q.commodity, q.variety, q.grade, q.arrivalDate].join("|").toLowerCase();
}

export interface NormalizeStats {
  accepted: number;
  duplicates: number;
  conflicts: number;
  rejected: Record<RejectReason, number>;
}

/**
 * Normalise raw records: keep only covered crops, reject invalid ones, and remove duplicates.
 * Exact duplicates are collapsed; the same mandi/variety/grade/date reported with DIFFERENT
 * prices is ambiguous, so all copies are dropped (counted as conflicts).
 */
export function normalizeRecords(raws: unknown[]): { quotes: MandiQuote[]; stats: NormalizeStats } {
  const stats: NormalizeStats = {
    accepted: 0,
    duplicates: 0,
    conflicts: 0,
    rejected: { missing_field: 0, bad_date: 0, bad_price: 0, price_order: 0, out_of_range: 0, outlier: 0 },
  };
  const byKey = new Map<string, MandiQuote | "conflict">();
  for (const raw of raws) {
    const result = normalizeRecord(raw);
    if ("reject" in result) {
      stats.rejected[result.reject]++;
      continue;
    }
    const key = quoteKey(result.quote);
    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, result.quote);
    } else if (existing === "conflict") {
      stats.conflicts++;
    } else if (
      existing.minPrice === result.quote.minPrice &&
      existing.maxPrice === result.quote.maxPrice &&
      existing.modalPrice === result.quote.modalPrice
    ) {
      stats.duplicates++;
    } else {
      byKey.set(key, "conflict");
      stats.conflicts += 2;
    }
  }
  const unique = [...byKey.values()].filter((q): q is MandiQuote => q !== "conflict");

  // Outlier check per commodity and report date: with enough reports, a modal price more than
  // 10× away from the commodity's median that day is almost certainly an entry/unit error.
  const groups = new Map<string, number[]>();
  for (const q of unique) {
    const g = `${q.commodity}|${q.arrivalDate}`.toLowerCase();
    groups.set(g, [...(groups.get(g) ?? []), q.modalPrice]);
  }
  const medians = new Map<string, number | null>();
  for (const [g, prices] of groups) medians.set(g, prices.length >= 5 ? median(prices) : null);
  const quotes = unique.filter((q) => {
    const m = medians.get(`${q.commodity}|${q.arrivalDate}`.toLowerCase());
    if (m && (q.modalPrice > m * 10 || q.modalPrice < m / 10)) {
      stats.rejected.outlier++;
      return false;
    }
    return true;
  });
  stats.accepted = quotes.length;
  return { quotes, stats };
}

// ---------------------------------------------------------------------------
// Fetching (timeouts, retries, rate limits, pagination)
// ---------------------------------------------------------------------------

export type AgmarknetErrorCode = "not_configured" | "unauthorized" | "rate_limited" | "timeout" | "upstream" | "bad_response";

export class AgmarknetError extends Error {
  code: AgmarknetErrorCode;
  constructor(code: AgmarknetErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface FetchOptions {
  apiKey: string | undefined;
  /** Exact-match filters supported by the API, e.g. { commodity: "Wheat", state: "Punjab" }. */
  filters?: Partial<Record<"state" | "district" | "market" | "commodity" | "variety" | "grade", string>>;
  pageSize?: number;
  maxPages?: number;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export interface FetchResult {
  records: unknown[];
  total: number;
  /** When data.gov.in last updated the dataset (ISO), if provided. */
  sourceUpdatedAt: string | null;
  pages: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function fetchPage(url: string, o: Required<Pick<FetchOptions, "timeoutMs" | "retries">> & { fetchImpl: typeof fetch; sleep: (ms: number) => Promise<void> }) {
  let attempt = 0;
  for (;;) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), o.timeoutMs);
    let res: Response;
    try {
      res = await o.fetchImpl(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    } catch (err) {
      clearTimeout(timer);
      const timedOut = err instanceof Error && err.name === "AbortError";
      if (attempt < o.retries) {
        await o.sleep(500 * 2 ** attempt);
        attempt++;
        continue;
      }
      throw new AgmarknetError(timedOut ? "timeout" : "upstream", timedOut ? "AGMARKNET request timed out" : "AGMARKNET request failed");
    }
    clearTimeout(timer);

    if (res.status === 401 || res.status === 403) throw new AgmarknetError("unauthorized", `AGMARKNET rejected the API key (${res.status})`);
    if (res.status === 429 || res.status >= 500) {
      if (attempt < o.retries) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : 500 * 2 ** attempt;
        await o.sleep(wait);
        attempt++;
        continue;
      }
      throw new AgmarknetError(res.status === 429 ? "rate_limited" : "upstream", `AGMARKNET responded ${res.status}`);
    }

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new AgmarknetError("bad_response", "AGMARKNET returned non-JSON");
    }
    if (!res.ok) {
      const msg = (body as { error?: string } | null)?.error ?? `HTTP ${res.status}`;
      // data.gov.in reports a missing/invalid key as a 400/403 with an error message.
      if (/key|authori[sz]/i.test(msg)) throw new AgmarknetError("unauthorized", msg);
      throw new AgmarknetError("upstream", msg);
    }
    return body;
  }
}

/** Fetch every page of the dataset (optionally filtered). Throws AgmarknetError on failure. */
export async function fetchAgmarknet(options: FetchOptions): Promise<FetchResult> {
  if (!options.apiKey) throw new AgmarknetError("not_configured", "DATA_GOV_IN_API_KEY is not set");
  const pageSize = options.pageSize ?? 500;
  const maxPages = options.maxPages ?? 40;
  const ctx = {
    timeoutMs: options.timeoutMs ?? 15000,
    retries: options.retries ?? 2,
    fetchImpl: options.fetchImpl ?? fetch,
    sleep: options.sleep ?? defaultSleep,
  };

  const records: unknown[] = [];
  let total = 0;
  let sourceUpdatedAt: string | null = null;
  let pages = 0;

  for (let offset = 0; pages < maxPages; offset += pageSize) {
    const params = new URLSearchParams({ "api-key": options.apiKey, format: "json", offset: String(offset), limit: String(pageSize) });
    for (const [field, value] of Object.entries(options.filters ?? {})) {
      if (value) params.set(`filters[${field}]`, value);
    }
    const body = (await fetchPage(`${AGMARKNET_API_URL}?${params}`, ctx)) as Record<string, unknown> | null;
    pages++;

    if (!body || body.status !== "ok" || !Array.isArray(body.records)) {
      throw new AgmarknetError("bad_response", "AGMARKNET response did not match the expected format");
    }
    const t = Number(body.total);
    if (!Number.isFinite(t) || t < 0) throw new AgmarknetError("bad_response", "AGMARKNET response has no valid total");
    total = t;
    if (typeof body.updated_date === "string") sourceUpdatedAt = body.updated_date;

    records.push(...body.records);
    if (body.records.length === 0 || records.length >= total) break;
  }
  return { records, total, sourceUpdatedAt, pages };
}

// ---------------------------------------------------------------------------
// Shaping data for the farmer
// ---------------------------------------------------------------------------

export interface PriceQuery {
  commodity: CommodityKey;
  state?: string;
  district?: string;
  variety?: string;
}

/** A mandi's newest report, with its previous report's modal price (for the up/down arrow). */
export type SummaryRow = MandiQuote & { prevModalPrice: number | null; prevDate: string | null };

export interface PriceSummary {
  rows: SummaryRow[];
  options: { states: string[]; districts: string[]; varieties: string[] };
  /** Newest report date among the rows (YYYY-MM-DD), or null if none. */
  latestDate: string | null;
  /** True when the rows come from more than one report date. */
  mixedDates: boolean;
  /** Median modal price of rows reported on latestDate (null if none). */
  referencePrice: number | null;
  /** Median modal price per report date for the same filters, oldest first (last 7 report dates). */
  trend: { date: string; modalPrice: number; reports: number }[];
}

const uniqueSorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/**
 * Filter quotes for a crop and location, keeping only the newest report for each
 * mandi + variety + grade (older reports of the same lot are superseded, not mixed in).
 */
export function summarize(quotes: MandiQuote[], query: PriceQuery): PriceSummary {
  const forCrop = quotes.filter((q) => q.key === query.commodity);

  const lotOf = (q: MandiQuote) => [q.state, q.district, q.market, q.commodity, q.variety, q.grade].join("|").toLowerCase();
  const latestPerLot = new Map<string, MandiQuote>();
  const previousPerLot = new Map<string, MandiQuote>();
  const keepPrevious = (lot: string, q: MandiQuote) => {
    const p = previousPerLot.get(lot);
    if (!p || q.arrivalDate > p.arrivalDate) previousPerLot.set(lot, q);
  };
  for (const q of forCrop) {
    const lot = lotOf(q);
    const newest = latestPerLot.get(lot);
    if (!newest || q.arrivalDate > newest.arrivalDate) {
      if (newest) keepPrevious(lot, newest);
      latestPerLot.set(lot, q);
    } else if (q.arrivalDate < newest.arrivalDate) keepPrevious(lot, q);
  }
  const latest: SummaryRow[] = [...latestPerLot.entries()].map(([lot, q]) => {
    const p = previousPerLot.get(lot);
    return { ...q, prevModalPrice: p?.modalPrice ?? null, prevDate: p?.arrivalDate ?? null };
  });

  const states = uniqueSorted(latest.map((q) => q.state));
  const inState = query.state ? latest.filter((q) => q.state === query.state) : latest;
  const districts = uniqueSorted(inState.map((q) => q.district));
  const inDistrict = query.district ? inState.filter((q) => q.district === query.district) : inState;
  const varieties = uniqueSorted(inDistrict.map((q) => q.variety));
  const rows = (query.variety ? inDistrict.filter((q) => q.variety === query.variety) : inDistrict).sort(
    (a, b) => b.arrivalDate.localeCompare(a.arrivalDate) || b.modalPrice - a.modalPrice
  );

  const dates = new Set(rows.map((r) => r.arrivalDate));
  const latestDate = rows.length ? rows[0].arrivalDate : null;
  const referencePrice = median(rows.filter((r) => r.arrivalDate === latestDate).map((r) => r.modalPrice));

  // Trend uses every cached report (not only each lot's newest), with the same place/variety filters.
  const byDate = new Map<string, number[]>();
  for (const q of forCrop) {
    if ((query.state && q.state !== query.state) || (query.district && q.district !== query.district) || (query.variety && q.variety !== query.variety)) continue;
    byDate.set(q.arrivalDate, [...(byDate.get(q.arrivalDate) ?? []), q.modalPrice]);
  }
  const trend = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, prices]) => ({ date, modalPrice: median(prices)!, reports: prices.length }));

  return { rows, options: { states, districts, varieties }, latestDate, mixedDates: dates.size > 1, referencePrice, trend };
}

/** Today's date in India (IST, UTC+5:30) as YYYY-MM-DD — mandis report on Indian dates. */
export function indiaToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export interface CatalogEntry {
  key: CommodityKey;
  /** Exact AGMARKNET name(s) covered by the key. */
  names: string[];
  /** Number of mandi reports in the cached period. */
  reports: number;
}

/** Every commodity present in the data, most-reported first (for "common crops" and search). */
export function buildCatalog(quotes: Pick<MandiQuote, "key" | "commodity">[]): CatalogEntry[] {
  const map = new Map<string, CatalogEntry>();
  for (const q of quotes) {
    const e = map.get(q.key) ?? { key: q.key, names: [], reports: 0 };
    if (!e.names.includes(q.commodity)) e.names.push(q.commodity);
    e.reports++;
    map.set(q.key, e);
  }
  return [...map.values()].sort((a, b) => b.reports - a.reports || a.key.localeCompare(b.key));
}

/** Public response shape shared by the Edge Function and the local dev route. */
export interface MandiPricesResponse {
  status: "fresh" | "stale" | "unavailable";
  /** Why data is stale or unavailable. */
  reason?: AgmarknetErrorCode | "no_data";
  commodity: CommodityKey;
  summary: PriceSummary | null;
  /** All commodities with reports in the cached period (for the crop picker). */
  catalog: CatalogEntry[];
  /** India date the server considers "today" (to flag older reports). */
  today: string;
  /** Local development only: example records (MANDI_DEMO=1, no key). The app labels them; never set in production. */
  demo?: boolean;
  lastSuccessfulFetch: string | null;
  sourceUpdatedAt: string | null;
  source: typeof AGMARKNET_SOURCE;
}
