import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { parseVideoUrl } from "@/lib/video";
import { isBlockedEitherWay } from "@/lib/blocking";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });

  const { data, error } = await supabase
    .from("trick_comments")
    .select("id, content, video_url, created_at, author_id, profiles!trick_comments_author_id_fkey(display_name, username, avatar_url)")
    .eq("trick_id", id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) { console.error("[API] comments", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  const comments = (data ?? []).map((r) => ({
    ...r,
    profile: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
  }));
  return NextResponse.json({ comments });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const content = typeof body.content === "string" ? body.content.trim().slice(0, 4000) : "";
  const rawVideo = typeof body.video_url === "string" ? body.video_url.trim() : "";
  if (!content && !rawVideo) return NextResponse.json({ error: "contentRequired" }, { status: 400 });

  let video_url: string | null = null;
  if (rawVideo) {
    const parsed = parseVideoUrl(rawVideo);
    if (!parsed) return NextResponse.json({ error: "invalidVideoUrl" }, { status: 400 });
    video_url = parsed.url;
  }

  const { data, error } = await supabase
    .from("trick_comments")
    .insert({ trick_id: id, author_id: user.id, content: content || "(video)", video_url })
    .select("id, content, video_url, created_at, author_id, profiles!trick_comments_author_id_fkey(display_name, username, avatar_url)")
    .single();

  if (error) { console.error("[API] comments", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  const row: Record<string, unknown> = data ?? {};
  return NextResponse.json({ ok: true, comment: { ...row, profile: Array.isArray(row.profiles) ? row.profiles[0] ?? null : row.profiles } });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: trickId } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const commentId = searchParams.get("commentId");
  if (!commentId) return NextResponse.json({ error: "missingCommentId" }, { status: 400 });

  const { error } = await supabase
    .from("trick_comments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", commentId)
    .eq("trick_id", trickId)
    .eq("author_id", user.id);
  if (error) { console.error("[API] comments", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}

