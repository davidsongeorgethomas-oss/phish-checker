import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Upstash Redis (free tier) for caching and rate limiting.
 * Vercel's Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN;
 * a direct Upstash setup uses UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
 * Without either, we fall back to in-memory (fine for local dev, best-effort on Vercel).
 */
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// ---------- Cache (stores only threat verdicts for a hashed link/domain, never email content) ----------

const memCache = new Map<string, { value: unknown; expires: number }>();

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (redis) {
    try {
      return (await redis.get<T>(key)) ?? null;
    } catch {
      return null;
    }
  }
  const hit = memCache.get(key);
  if (!hit || hit.expires < Date.now()) return null;
  return hit.value as T;
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  if (redis) {
    try {
      await redis.set(key, value, { ex: ttlSeconds });
    } catch {
      /* cache is optional */
    }
    return;
  }
  if (memCache.size > 2000) memCache.clear();
  memCache.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
}

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Buffer.from(buf).toString("hex").slice(0, 32);
}

// ---------- Rate limiting ----------

type Limiter = { limit: (id: string) => Promise<{ success: boolean; reset: number }> };

function memoryLimiter(max: number, windowMs: number): Limiter {
  const hits = new Map<string, number[]>();
  return {
    async limit(id) {
      const now = Date.now();
      const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
      if (hits.size > 5000) hits.clear();
      if (recent.length >= max) {
        hits.set(id, recent);
        return { success: false, reset: recent[0] + windowMs };
      }
      recent.push(now);
      hits.set(id, recent);
      return { success: true, reset: now + windowMs };
    },
  };
}

function makeLimiter(prefix: string, max: number, window: `${number} m` | `${number} h`, windowMs: number): Limiter {
  if (!redis) return memoryLimiter(max, windowMs);
  return new Ratelimit({ redis, prefix: `rl:${prefix}`, limiter: Ratelimit.slidingWindow(max, window) });
}

/** 10 analyses per 10 minutes, 3 safe-previews per 10 minutes, per visitor IP. */
export const analyzeLimiter = makeLimiter("analyze", 10, "10 m", 10 * 60_000);
export const scanLimiter = makeLimiter("scan", 3, "10 m", 10 * 60_000);
/** Polling the preview result is cheap; just stop runaway loops. */
export const pollLimiter = makeLimiter("poll", 60, "10 m", 10 * 60_000);

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

export const usingRedis = Boolean(redis);
