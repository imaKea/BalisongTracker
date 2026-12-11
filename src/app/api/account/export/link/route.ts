import { NextResponse } from "next/server";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";

const EXPIRY_SECONDS = 3600; // 1 hour

export async function POST() {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [profile, posts, comments, saved, progress] = await Promise.all([
    supabase.from("profiles").select("id, display_name, username, country_code, preferred_language, bio, created_at").eq("id", user.id).maybeSingle(),
    supabase.from("community_posts").select("id, content, category, created_at").eq("author_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("comments").select("id, post_id, content, created_at").eq("author_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("saved_posts").select("post_id, created_at").eq("user_id", user.id).limit(200),
    supabase.from("user_trick_progress").select("trick_id, status, updated_at").eq("user_id", user.id).limit(500),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    user_id: user.id,
    email: user.email,
    profile: profile.data ?? null,
    posts: posts.data ?? [],
    comments: comments.data ?? [],
    saved_posts: saved.data ?? [],
    trick_progress: progress.data ?? [],
  };

  const path = `${user.id}/${crypto.randomUUID()}.json`;
  const { error: upErr } = await admin.storage.from("account-exports").upload(path, JSON.stringify(payload, null, 2), {
    contentType: "application/json", upsert: false,
  });
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

  const { data: signed } = await admin.storage.from("account-exports").createSignedUrl(path, EXPIRY_SECONDS);
  if (!signed) return NextResponse.json({ error: "failed" }, { status: 500 });

  // Completion state is server-assigned (guard_account_request_insert_state
  // requires user-created requests to start pending), so record via admin.
  await admin.from("account_requests").insert({ user_id: user.id, kind: "export", status: "completed", download_path: path, completed_at: new Date().toISOString() });

  return NextResponse.json({ ok: true, url: signed.signedUrl, expires_in: EXPIRY_SECONDS });
}
