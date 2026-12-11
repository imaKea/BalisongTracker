import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const NOINDEX = "noindex, nofollow, noarchive";

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "X-Robots-Tag": NOINDEX,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Keep-alive endpoint for Supabase Free.
 * Runs one lightweight query (does not return any rows) so the project is not
 * paused for inactivity. Rate limited and marked noindex.
 */
export async function GET(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = await checkRateLimit(`health_ip:${ip}`, 60, 60);
  if (!limit.allowed) {
    return json({ ok: false, error: "rateLimited" }, 429);
  }

  const timestamp = new Date().toISOString();

  const admin = createAdminSupabaseClient();

  if (!admin) {
    return json({ ok: false, timestamp, db: "unconfigured" }, 503);
  }

  const { error } = await admin.from("tricks").select("id").limit(1);

  if (error) {
    return json({ ok: false, timestamp, db: "error" }, 503);
  }

  return json({ ok: true, timestamp });
}
