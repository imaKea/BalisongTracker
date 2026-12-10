import { NextResponse } from "next/server";
import { createServerSupabaseClient, createAdminSupabaseClient } from "@/lib/supabase/server";
import { reportSchema } from "@/lib/validations/phase4";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/utils";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`report:${user.id}`, 10, 3600);
  if (!rl.allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const body = await request.json();
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const targetTable = { listing: "listings", review: "reviews", profile: "profiles", trick: "tricks" }[parsed.data.targetType];
  const { data: target } = await admin.from(targetTable).select("id").eq("id", parsed.data.targetId).maybeSingle();
  if (!target) return NextResponse.json({ error: "targetNotFound" }, { status: 404 });

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: sanitizeText(parsed.data.reason),
    details: parsed.data.details ? sanitizeText(parsed.data.details) : null,
  });

  if (error) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
