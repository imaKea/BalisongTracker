import { createAdminSupabaseClient } from "@/lib/supabase/server";

const memoryStore = new Map<string, { count: number; windowStart: number }>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

/**
 * Sliding/fixed window rate limiter backed by Supabase `rate_limits` table,
 * with in-memory fallback when Supabase service role is not configured.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const admin = createAdminSupabaseClient();

  if (!admin) {
    const entry = memoryStore.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      memoryStore.set(key, { count: 1, windowStart: now });
      return { allowed: true, remaining: Math.max(0, limit - 1) };
    }
    if (entry.count >= limit) {
      return { allowed: false, remaining: 0 };
    }
    entry.count += 1;
    return { allowed: true, remaining: Math.max(0, limit - entry.count) };
  }

  const { data: existing } = await admin
    .from("rate_limits")
    .select("count, window_start")
    .eq("key", key)
    .maybeSingle();

  if (!existing) {
    await admin.from("rate_limits").upsert({
      key,
      count: 1,
      window_start: new Date(now).toISOString(),
    });
    return { allowed: true, remaining: Math.max(0, limit - 1) };
  }

  const windowStartMs = new Date(existing.window_start).getTime();
  if (now - windowStartMs >= windowMs) {
    await admin
      .from("rate_limits")
      .update({ count: 1, window_start: new Date(now).toISOString() })
      .eq("key", key);
    return { allowed: true, remaining: Math.max(0, limit - 1) };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  const nextCount = existing.count + 1;
  await admin
    .from("rate_limits")
    .update({ count: nextCount })
    .eq("key", key);

  return { allowed: true, remaining: Math.max(0, limit - nextCount) };
}
