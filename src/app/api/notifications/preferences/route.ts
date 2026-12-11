import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const KEYS = [
  "new_follower", "post_reaction", "new_comment", "comment_reply", "mention",
  "helpful_contribution", "badge_earned", "community_announcement",
  "account_security", "moderation_update", "email_enabled",
] as const;

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle();
  const defaults: Record<string, boolean> = {};
  for (const k of KEYS) defaults[k] = k === "email_enabled" ? false : true;
  return NextResponse.json({ preferences: { ...defaults, ...(data ?? {}) } });
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const patch: Record<string, boolean> = {};
  for (const k of KEYS) if (typeof body[k] === "boolean") patch[k] = body[k];

  const { error } = await supabase.from("notification_preferences").upsert(
    { user_id: user.id, ...patch, updated_at: new Date().toISOString() },
    { onConflict: "user_id" }
  );
  if (error) { console.error("[API] preferences", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
