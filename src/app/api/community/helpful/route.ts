import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isBlockedEitherWay } from "@/lib/blocking";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notifyUser } from "@/lib/notifications";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const postId = searchParams.get("postId");
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ count: 0, voted: false });
  const { data: { user } } = await supabase.auth.getUser();

  const [{ count }, mine] = await Promise.all([
    supabase.from("helpful_votes").select("*", { count: "exact", head: true }).eq("contribution_id", postId),
    user ? supabase.from("helpful_votes").select("id").eq("contribution_id", postId).eq("voter_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return NextResponse.json({ count: count ?? 0, voted: !!mine.data });
}

async function maybeAwardBadges(supabase: SupabaseClient, authorId: string) {
  const { count } = await supabase.from("helpful_votes").select("*", { count: "exact", head: true }).eq("user_id", authorId);
  const total = count ?? 0;
  const tiers = [
    { type: "helpfulness", min: 1, en: "Received at least 1 helpful vote", vi: "Nhận ít nhất 1 phiếu hữu ích" },
    { type: "contribution", min: 5, en: "Received at least 5 helpful votes", vi: "Nhận ít nhất 5 phiếu hữu ích" },
  ];
  for (const t of tiers) {
    if (total < t.min) continue;
    const { data: badge } = await supabase.from("badges").upsert({
      user_id: authorId, badge_type: t.type, criteria_en: t.en, criteria_vi: t.vi,
    }, { onConflict: "user_id,badge_type" }).select("id").maybeSingle();
    if (badge?.id) {
      await supabase.from("earned_badges").upsert({ user_id: authorId, badge_id: badge.id }, { onConflict: "user_id,badge_id" });
    }
  }
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const postId = typeof body.postId === "string" ? body.postId : "";
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const { data: post } = await supabase.from("community_posts").select("author_id").eq("id", postId).maybeSingle();
  if (!post) return NextResponse.json({ error: "notFound" }, { status: 404 });
  if (post.author_id === user.id) return NextResponse.json({ error: "selfVote" }, { status: 400 });
  if (await isBlockedEitherWay(supabase, user.id, post.author_id)) return NextResponse.json({ error: "blocked" }, { status: 403 });

  const { data: existing } = await supabase
    .from("helpful_votes")
    .select("id")
    .eq("contribution_id", postId)
    .eq("voter_id", user.id)
    .maybeSingle();

  const { error } = await supabase.from("helpful_votes").upsert({
    user_id: post.author_id, contribution_id: postId, voter_id: user.id,
  }, { onConflict: "voter_id,contribution_id" });
  if (error) { console.error("[API] helpful", error.message); return NextResponse.json({ error: "serverError" }, { status: 400 }); }

  await maybeAwardBadges(supabase, post.author_id);

  if (!existing) {
    const { data: me } = await supabase.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
    const myName = me?.display_name || me?.username || "Someone";
    await notifyUser({
      userId: post.author_id,
      actorId: user.id,
      type: "helpful_contribution",
      titleEn: "Helpful vote",
      titleVi: "Phiếu hữu ích",
      bodyEn: `${myName} marked your post as helpful.`,
      bodyVi: `${myName} đã đánh dấu bài đăng của bạn là hữu ích.`,
      linkUrl: `/community/${postId}`,
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const postId = typeof body.postId === "string" ? body.postId : "";
  if (!postId) return NextResponse.json({ error: "postId required" }, { status: 400 });

  const { error } = await supabase.from("helpful_votes").delete().eq("contribution_id", postId).eq("voter_id", user.id);
  if (error) { console.error("[API] helpful", error.message); return NextResponse.json({ error: "serverError" }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
