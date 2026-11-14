/**
 * POST { commodity, state?, district?, variety? }  →  latest official AGMARKNET mandi prices.
 *   commodity: a core crop key ("wheat", "paddy", …) or "agm:<exact AGMARKNET commodity name>".
 *   Every AGMARKNET commodity is supported; the response also lists all commodities (catalog).
 *
 * - The data.gov.in key (DATA_GOV_IN_API_KEY) stays here on the server.
 * - Server-side cache in Postgres (mandi_prices) with a configurable expiry
 *   (MANDI_CACHE_TTL_MINUTES, default 60). The whole daily dataset is synced at most once
 *   per expiry and shared by every crop and visitor.
 * - If the source fails, the last saved prices are returned and marked "stale";
 *   if nothing is saved, "unavailable". Prices are never invented.
 * - Optional per-IP rate limit when Upstash is configured.
 */
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { ConfigError, clientIp, fail, json, preflight, requireEnv } from "../_shared/http.ts";
import { MINUTE, allow } from "../_shared/ratelimit.ts";
import {
  AGMARKNET_SOURCE,
  AgmarknetError,
  agmarknetNamesForKey,
  commodityKeyForName,
  fetchAgmarknet,
  isCommodityKey,
  indiaToday,
  normalizeRecords,
  summarize,
  type CatalogEntry,
  type CommodityKey,
  type CropKey,
  type MandiPricesResponse,
  type MandiQuote,
} from "../_shared/agmarknet.ts";

const SOURCE_ID = "agmarknet";
const HISTORY_DAYS = 14; // how far back to look for the latest report of each mandi
const MIN_RETRY_MS = 2 * MINUTE; // don't hammer the source after a failure

// deno-lint-ignore no-explicit-any
type Db = any;

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return fail(req, 400, "bad_request");
    }
    const commodity = body?.commodity as CommodityKey;
    const optional = (v: unknown) => (typeof v === "string" && v.trim() && v.length <= 120 ? v.trim() : undefined);
    if (
      !body ||
      typeof body !== "object" ||
      !isCommodityKey(commodity) ||
      Object.keys(body).some((k) => !["commodity", "state", "district", "variety"].includes(k))
    ) {
      return fail(req, 400, "bad_request");
    }

    if (Deno.env.get("UPSTASH_REDIS_REST_URL") && !(await allow(`prices:ip:${clientIp(req)}`, 120, 15 * MINUTE))) {
      return fail(req, 429, "rate_limited");
    }

    const db = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const syncError = await syncIfExpired(db);
    const state = await readSyncState(db);
    const quotes = await readQuotes(db, commodity);
    const catalog = await readCatalog(db);
    const summary = summarize(quotes, { commodity, state: optional(body.state), district: optional(body.district), variety: optional(body.variety) });

    const ttlMs = ttlMinutes() * MINUTE;
    const lastSuccess = state?.last_success_at ?? null;
    const cacheFresh = lastSuccess !== null && Date.now() - new Date(lastSuccess).getTime() <= ttlMs;

    const response: MandiPricesResponse = {
      status: quotes.length === 0 ? "unavailable" : cacheFresh && !syncError ? "fresh" : "stale",
      reason: quotes.length === 0 ? (syncError ?? "no_data") : cacheFresh && !syncError ? undefined : (syncError ?? undefined),
      commodity,
      summary: quotes.length ? summary : null,
      catalog,
      today: indiaToday(),
      lastSuccessfulFetch: lastSuccess,
      sourceUpdatedAt: state?.source_updated_at ?? null,
      source: AGMARKNET_SOURCE,
    };
    return json(req, 200, response);
  } catch (err) {
    console.error("mandi-prices error", err instanceof ConfigError ? err.message : err);
    return fail(req, 503, "service_unavailable");
  }
});

function ttlMinutes() {
  const v = Number(Deno.env.get("MANDI_CACHE_TTL_MINUTES") ?? "60");
  return Number.isFinite(v) && v >= 5 ? v : 60;
}

async function readSyncState(db: Db) {
  const { data, error } = await db.from("mandi_sync_state").select("*").eq("source", SOURCE_ID).maybeSingle();
  if (error) throw error;
  return data as { last_attempt_at: string | null; last_success_at: string | null; source_updated_at: string | null } | null;
}

/** Refresh the cache from data.gov.in if it has expired. Returns an error code if the refresh failed. */
async function syncIfExpired(db: Db): Promise<MandiPricesResponse["reason"] | null> {
  const state = await readSyncState(db);
  const now = Date.now();
  const lastSuccess = state?.last_success_at ? new Date(state.last_success_at).getTime() : 0;
  const lastAttempt = state?.last_attempt_at ? new Date(state.last_attempt_at).getTime() : 0;
  if (now - lastSuccess <= ttlMinutes() * MINUTE) return null;
  // Another request started a refresh moments ago: serve the saved prices (not an error).
  // With nothing saved yet, say "not available right now" rather than "no reports".
  if (now - lastAttempt < MIN_RETRY_MS) return lastSuccess ? null : "upstream";

  await db.from("mandi_sync_state").upsert({ source: SOURCE_ID, last_attempt_at: new Date(now).toISOString() });

  try {
    const result = await fetchAgmarknet({ apiKey: Deno.env.get("DATA_GOV_IN_API_KEY") });
    const { quotes, stats } = normalizeRecords(result.records);

    for (let i = 0; i < quotes.length; i += 500) {
      const rows = quotes.slice(i, i + 500).map((q) => ({
        crop: q.crop,
        commodity: q.commodity,
        variety: q.variety,
        grade: q.grade,
        state: q.state,
        district: q.district,
        market: q.market,
        arrival_date: q.arrivalDate,
        min_price: q.minPrice,
        max_price: q.maxPrice,
        modal_price: q.modalPrice,
        fetched_at: new Date().toISOString(),
      }));
      const { error } = await db
        .from("mandi_prices")
        .upsert(rows, { onConflict: "state,district,market,commodity,variety,grade,arrival_date" });
      if (error) throw error;
    }

    await db.from("mandi_sync_state").upsert({
      source: SOURCE_ID,
      last_attempt_at: new Date(now).toISOString(),
      last_success_at: new Date().toISOString(),
      source_updated_at: result.sourceUpdatedAt,
      last_error: null,
      records_seen: result.records.length,
      stats,
    });
    return null;
  } catch (err) {
    const code = err instanceof AgmarknetError ? err.code : "upstream";
    console.error("AGMARKNET sync failed", code, err instanceof Error ? err.message : "");
    await db.from("mandi_sync_state").upsert({ source: SOURCE_ID, last_attempt_at: new Date(now).toISOString(), last_error: code });
    return code;
  }
}

function sinceDate() {
  return new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10);
}

async function readCatalog(db: Db): Promise<CatalogEntry[]> {
  const { data, error } = await db.rpc("mandi_commodity_catalog", { since: sinceDate() });
  if (error) throw error;
  const rows = (data ?? []) as { commodity: string; reports: number }[];
  // Expand counts into the shared builder so core crops group their AGMARKNET names.
  const map = new Map<string, CatalogEntry>();
  for (const r of rows) {
    const key = commodityKeyForName(r.commodity);
    const e = map.get(key) ?? { key, names: [], reports: 0 };
    e.names.push(r.commodity);
    e.reports += Number(r.reports);
    map.set(key, e);
  }
  return [...map.values()].sort((a, b) => b.reports - a.reports || a.key.localeCompare(b.key));
}

async function readQuotes(db: Db, commodity: CommodityKey): Promise<MandiQuote[]> {
  const { data, error } = await db
    .from("mandi_prices")
    .select("crop, commodity, variety, grade, state, district, market, arrival_date, min_price, max_price, modal_price")
    .in("commodity", agmarknetNamesForKey(commodity))
    .gte("arrival_date", sinceDate())
    .limit(10000);
  if (error) throw error;
  return (data ?? []).map((r: Record<string, unknown>) => ({
    key: commodityKeyForName(String(r.commodity)),
    crop: (r.crop as CropKey | null) ?? null,
    commodity: String(r.commodity),
    variety: String(r.variety),
    grade: String(r.grade),
    state: String(r.state),
    district: String(r.district),
    market: String(r.market),
    arrivalDate: String(r.arrival_date),
    minPrice: Number(r.min_price),
    maxPrice: Number(r.max_price),
    modalPrice: Number(r.modal_price),
  }));
}
