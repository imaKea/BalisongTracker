import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const store = new Map<string, { count: number; windowStart: number }>();

export interface RateLimitResult {
  allowed: boolean;
}

/**
 * Client IP for rate-limit keys. The app deploys on Vercel, whose edge sets
 * (and overwrites) `x-real-ip` server-side, so clients cannot spoof it
 * through Vercel. Client-supplied forwarding headers such as
 * `x-forwarded-for` / `cf-connecting-ip` are deliberately NOT trusted.
 * Without a platform header, all callers share the "unknown" bucket and
 * per-account keys still protect authenticated endpoints.
 */
export function getClientIp(headers: Headers): string {
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Atomic rate limiting via the bump_rate_limit() SQL function (single
 * upsert, safe under concurrency), callable by service_role only.
 * Falls back to a single-process in-memory counter only when no
 * service-role client is configured (local dev without the key); that
 * fallback is not shared across server instances.
 *
 * Fail-closed: if the RPC errors, the request is denied and the error is
 * logged server-side instead of leaking limits silently.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  client?: SupabaseClient | null,
): Promise<RateLimitResult> {
  const admin = client === undefined ? createAdminSupabaseClient() : client;
  if (admin) {
    try {
      const { data, error } = await admin.rpc("bump_rate_limit", {
        p_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });
      if (error) {
        console.error("[RATE_LIMIT] bump_rate_limit failed:", error.message, { key });
        return { allowed: false };
      }
      return { allowed: data === true };
    } catch (err) {
      console.error("[RATE_LIMIT] bump_rate_limit threw:", err, { key });
      return { allowed: false };
    }
  }

  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now - entry.windowStart >= windowSeconds * 1000) {
    store.set(key, { count: 1, windowStart: now });
    return { allowed: limit >= 1 };
  }
  entry.count += 1;
  return { allowed: entry.count <= limit };
}
