import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const [profile, posts, comments, saved, progress] = await Promise.all([
      supabase.from("profiles").select("id, display_name, username, country_code, preferred_language, bio, created_at").eq("id", user.id).maybeSingle(),
      supabase.from("community_posts").select("id, content, category, created_at").eq("author_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("comments").select("id, post_id, content, created_at").eq("author_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("saved_posts").select("post_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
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

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="balisongtracker-export-${user.id}.json"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}