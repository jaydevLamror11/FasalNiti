/**
 * LOCAL DEVELOPMENT ONLY — GET /api/mandi-prices?commodity=wheat&state=…&district=…&variety=…
 *   commodity: a core crop key ("wheat", …) or "agm:<exact AGMARKNET commodity name>".
 *
 * The ".dev.ts" suffix is only recognised by `next dev` (see pageExtensions in next.config.ts),
 * so this route never exists in the static Firebase build. In production the browser calls the
 * Supabase Edge Function `mandi-prices` instead, which caches in Postgres.
 *
 * The data.gov.in key is read from .env.local (DATA_GOV_IN_API_KEY, no NEXT_PUBLIC_ prefix),
 * so it stays on the server. Cache: in memory, MANDI_CACHE_TTL_MINUTES (default 60).
 */
import {
  AGMARKNET_SOURCE,
  AgmarknetError,
  buildCatalog,
  fetchAgmarknet,
  isCommodityKey,
  indiaToday,
  normalizeRecords,
  quoteKey,
  summarize,
  type AgmarknetErrorCode,
  type MandiPricesResponse,
  type MandiQuote,
} from "../../../../supabase/functions/_shared/agmarknet";
import { demoAgmarknetRecords } from "@/lib/agmarknetDemo";

const cache = {
  quotes: new Map<string, MandiQuote>(), // accumulates across refreshes, like the Postgres cache
  lastSuccess: null as string | null,
  lastAttempt: 0,
  sourceUpdatedAt: null as string | null,
  lastError: null as AgmarknetErrorCode | null,
  /** A refresh in progress; concurrent requests wait for it instead of reporting stale data. */
  inFlight: null as Promise<void> | null,
  demo: false,
};

/** MANDI_DEMO=1 without a key: serve labelled example records so the UI can be reviewed. */
const demoMode = () => !process.env.DATA_GOV_IN_API_KEY && process.env.MANDI_DEMO === "1";

function ttlMs() {
  const v = Number(process.env.MANDI_CACHE_TTL_MINUTES ?? "60");
  return (Number.isFinite(v) && v >= 1 ? v : 60) * 60_000;
}

async function refreshIfExpired() {
  if (cache.inFlight) return cache.inFlight; // share the refresh already running
  const now = Date.now();
  // A key added or removed in .env.local switches between real and example prices right away.
  const fresh = cache.lastSuccess && now - new Date(cache.lastSuccess).getTime() <= ttlMs() && demoMode() === cache.demo;
  // After a failure, wait a minute before trying the source again.
  if (fresh || (cache.lastError && now - cache.lastAttempt < 60_000)) return;
  cache.lastAttempt = now;
  cache.inFlight = doRefresh().finally(() => {
    cache.inFlight = null;
  });
  return cache.inFlight;
}

async function doRefresh() {
  try {
    const demo = demoMode();
    if (demo !== cache.demo) cache.quotes.clear(); // key added or removed: never mix example prices with real ones
    cache.demo = demo;
    const result = cache.demo
      ? { records: demoAgmarknetRecords(indiaToday()), sourceUpdatedAt: null }
      : await fetchAgmarknet({ apiKey: process.env.DATA_GOV_IN_API_KEY });
    const { quotes, stats } = normalizeRecords(result.records);
    for (const q of quotes) cache.quotes.set(quoteKey(q), q);
    cache.lastSuccess = new Date().toISOString();
    cache.sourceUpdatedAt = result.sourceUpdatedAt;
    cache.lastError = null;
    console.log(`[mandi-prices] synced ${result.records.length} records (${stats.accepted} usable)`, JSON.stringify(stats.rejected));
  } catch (err) {
    cache.lastError = err instanceof AgmarknetError ? err.code : "upstream";
    console.error("[mandi-prices] sync failed:", cache.lastError);
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const commodity = params.get("commodity");
  if (!isCommodityKey(commodity)) return Response.json({ error: "bad_request" }, { status: 400 });
  const pick = (k: string) => params.get(k)?.trim() || undefined;

  await refreshIfExpired();

  const since = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  const recent = [...cache.quotes.values()].filter((q) => q.arrivalDate >= since);
  const quotes = recent.filter((q) => q.key === commodity);
  const summary = summarize(quotes, { commodity, state: pick("state"), district: pick("district"), variety: pick("variety") });
  const fresh = !cache.lastError && cache.lastSuccess !== null && Date.now() - new Date(cache.lastSuccess).getTime() <= ttlMs();

  const body: MandiPricesResponse = {
    status: quotes.length === 0 ? "unavailable" : fresh ? "fresh" : "stale",
    reason: quotes.length === 0 ? (cache.lastError ?? "no_data") : fresh ? undefined : (cache.lastError ?? undefined),
    commodity,
    summary: quotes.length ? summary : null,
    catalog: buildCatalog(recent),
    today: indiaToday(),
    lastSuccessfulFetch: cache.lastSuccess,
    sourceUpdatedAt: cache.sourceUpdatedAt,
    source: AGMARKNET_SOURCE,
    ...(cache.demo ? { demo: true } : {}),
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
