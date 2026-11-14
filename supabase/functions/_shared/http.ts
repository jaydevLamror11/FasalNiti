/** CORS + JSON helpers. Allowed browser origins come from the ALLOWED_ORIGINS secret (comma-separated). */

function allowedOrigins(): string[] {
  return (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowedOrigins().includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

export function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** Stable error codes the frontend translates; never leak internals. */
export function fail(req: Request, status: number, code: string): Response {
  return json(req, status, { error: code });
}

/**
 * Handle CORS preflight and method checks. Returns a Response to send immediately, or null to continue.
 */
export function preflight(req: Request): Response | null {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return fail(req, 405, "method_not_allowed");
  return null;
}

/** Parse a JSON object body whose keys are EXACTLY `allowed` (unknown keys are rejected). */
export async function readStrictBody(req: Request, allowed: string[]): Promise<Record<string, unknown> | null> {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 4096) return null;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== allowed.length || !keys.every((k) => allowed.includes(k))) return null;
  return body as Record<string, unknown>;
}

/**
 * Best-effort client IP. Cloudflare sets cf-connecting-ip (and overwrites any client-sent value);
 * otherwise use the platform's forwarding headers.
 */
export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export class ConfigError extends Error {}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new ConfigError(`Missing secret: ${name}`);
  return value;
}
