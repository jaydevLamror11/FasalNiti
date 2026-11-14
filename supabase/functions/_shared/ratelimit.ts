import { requireEnv } from "./http.ts";

/**
 * Distributed sliding-window rate limit on Upstash Redis (REST API).
 * Atomic Lua script: drop entries older than the window, and only record this
 * request if the count is still under the limit.
 *
 * Fails CLOSED: if Upstash is not configured or unreachable, this throws and the
 * caller must refuse the request (we never send OTPs without abuse protection).
 */
const SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
if redis.call('ZCARD', key) >= limit then
  return 0
end
redis.call('ZADD', key, now, ARGV[4])
redis.call('PEXPIRE', key, window)
return 1
`;

export const MINUTE = 60_000;

export async function allow(key: string, limit: number, windowMs: number): Promise<boolean> {
  const url = requireEnv("UPSTASH_REDIS_REST_URL");
  const token = requireEnv("UPSTASH_REDIS_REST_TOKEN");
  const now = Date.now();
  const member = `${now}-${crypto.randomUUID()}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", SCRIPT, "1", `fasalniti:rl:${key}`, String(now), String(windowMs), String(limit), member]),
  });
  if (!res.ok) throw new Error(`Upstash error ${res.status}`);
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) throw new Error(`Upstash error: ${data.error}`);
  return data.result === 1;
}
