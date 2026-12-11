
export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") || user?.id;
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const type = searchParams.get("type") || "followers"; // followers | following

  if (type === "following") {
    const { data, error } = await supabase
      .from("follows")
      .select("following_id, created_at, profiles!follows_following_id_fkey(display_name, username, avatar_url)")
      .eq("follower_id", userId)
      .order("created_at", { ascending: false });
    if (error) { console.error("[API] follows", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
    const following = (data ?? []).map((r) => ({
      id: r.following_id, created_at: r.created_at,
      profile: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
    }));
    return NextResponse.json({ following });
  }

  const { data, error } = await supabase
    .from("follows")
    .select("follower_id, created_at, profiles!follows_follower_id_fkey(display_name, username, avatar_url)")
    .eq("following_id", userId)
    .order("created_at", { ascending: false });
  if (error) { console.error("[API] follows", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  const followers = (data ?? []).map((r) => ({
    id: r.follower_id, created_at: r.created_at,
    profile: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
  }));
  return NextResponse.json({ followers });
}
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isBlockedEitherWay } from "@/lib/blocking";
import { notifyUser } from "@/lib/notifications";

export async function POST(request: Request) {
  try {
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

    const { followingId } = await request.json();

    if (!followingId) {
      return NextResponse.json({ error: "missingFollowingId" }, { status: 400 });
    }

    // Prevent self-follow
    if (followingId === user.id) {
      return NextResponse.json({ error: "cannotFollowSelf" }, { status: 400 });
    }

    if (await isBlockedEitherWay(supabase, user.id, followingId)) {
      return NextResponse.json({ error: "blocked" }, { status: 403 });
    }

    // Check if already following
    const { data: existing } = await supabase
      .from("follows")
      .select("*")
      .eq("follower_id", user.id)
      .eq("following_id", followingId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: "alreadyFollowing" }, { status: 409 });
    }

    // Create follow relationship
    const { error } = await supabase
      .from("follows")
      .insert({
        follower_id: user.id,
        following_id: followingId,
      });

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    // Create notification for the followed user (respects preferences).
    const { data: me } = await supabase.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
    const myName = me?.display_name || me?.username || "Someone";
    const myHref = `/u/${encodeURIComponent(me?.username || me?.display_name || user.id)}`;
    await notifyUser({
      userId: followingId,
      actorId: user.id,
      type: "new_follower",
      titleEn: "New follower",
      titleVi: "Người theo dõi mới",
      bodyEn: `${myName} started following you.`,
      bodyVi: `${myName} đã bắt đầu theo dõi bạn.`,
      linkUrl: myHref,
    });
    try {
      const { sendOptionalNotificationEmail } = await import("@/lib/email/resend");
      void sendOptionalNotificationEmail({ userId: followingId, type: "new_follower", title: "New follower", body: (myName || "Someone") + " started following you.", linkUrl: myHref });
    } catch {}

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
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

    const { followingId } = await request.json();

    if (!followingId) {
      return NextResponse.json({ error: "missingFollowingId" }, { status: 400 });
    }

    // Remove follow relationship
    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("follower_id", user.id)
      .eq("following_id", followingId);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}


