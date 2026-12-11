import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isBlockedEitherWay } from "@/lib/blocking";
import { notifyUser } from "@/lib/notifications";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const postId = searchParams.get("postId");
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ count: 0, liked: false });

  const { data: { user } } = await supabase.auth.getUser();

  const [{ count }, likedRes] = await Promise.all([
    supabase.from("post_likes").select("*", { count: "exact", head: true }).eq("post_id", postId),
    user
      ? supabase.from("post_likes").select("post_id").eq("post_id", postId).eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return NextResponse.json({ count: count ?? 0, liked: !!likedRes.data });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const postId = typeof body.postId === "string" ? body.postId : "";
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });
  const { data: post } = await supabase.from("community_posts").select("author_id").eq("id", postId).maybeSingle();
  if (post?.author_id && await isBlockedEitherWay(supabase, user.id, post.author_id)) return NextResponse.json({ error: "blocked" }, { status: 403 });

  const { data: existing } = await supabase
    .from("post_likes")
    .select("post_id")
    .eq("user_id", user.id)
    .eq("post_id", postId)
    .maybeSingle();

  const { error } = await supabase.from("post_likes").upsert({ user_id: user.id, post_id: postId }, { onConflict: "user_id,post_id" });
  if (error) { console.error("[LIKES] POST error:", error.message); return NextResponse.json({ error: "serverError" }, { status: 400 }); }

  if (!existing && post?.author_id && post.author_id !== user.id) {
    const { data: me } = await supabase.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
    const myName = me?.display_name || me?.username || "Someone";
    await notifyUser({
      userId: post.author_id,
      actorId: user.id,
      type: "post_reaction",
      titleEn: "New like",
      titleVi: "Lượt thích mới",
      bodyEn: `${myName} liked your post.`,
      bodyVi: `${myName} đã thích bài đăng của bạn.`,
      linkUrl: `/community/${postId}`,
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const postId = typeof body.postId === "string" ? body.postId : "";
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const { error } = await supabase.from("post_likes").delete().eq("user_id", user.id).eq("post_id", postId);
  if (error) { console.error("[API] likes", error.message); return NextResponse.json({ error: "serverError" }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}

