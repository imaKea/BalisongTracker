import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

const MEMBER_FIELDS = "id, display_name, username, country_code, avatar_url, created_at, is_verified";

type MemberRow = {
  id: string;
  display_name: string | null;
  username: string | null;
  country_code: string | null;
  avatar_url: string | null;
  created_at: string;
  is_verified: boolean | null;
};

async function annotate(supabase: SupabaseClient, userId: string | undefined, rows: MemberRow[]) {
  const visible = rows.filter((p) => p.id !== userId);
  let followingIds: string[] = [];
  if (userId && visible.length) {
    const { data } = await supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", userId)
      .in("following_id", visible.map((p) => p.id));
    followingIds = (data ?? []).map((f) => f.following_id);
  }
  return visible.map((p) => ({ ...format(p), is_following: followingIds.includes(p.id) }));
}

function format(p: MemberRow) {
  return {
    id: p.id,
    display_name: p.display_name,
    username: p.username || null,
    country_code: p.country_code,
    avatar_url: p.avatar_url || null,
    joined_at: p.created_at,
    is_verified: p.is_verified,
  };
}

async function activeRanking(supabase: SupabaseClient) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("community_posts")
    .select("author_id, created_at")
    .eq("status", "published")
    .is("deleted_at", null)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1000);
  const rank = new Map<string, number>();
  for (const row of data ?? []) {
    if (!rank.has(row.author_id)) rank.set(row.author_id, rank.size);
  }
  return rank;
}

async function followerRanking(supabase: SupabaseClient) {
  const { data } = await supabase.from("follows").select("following_id").limit(5000);
  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    counts.set(row.following_id, (counts.get(row.following_id) ?? 0) + 1);
  }
  return counts;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || "recent";
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
    const pageSize = 20;

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const { data: { user } } = await supabase.auth.getUser();

    const base = () =>
      supabase
        .from("profiles")
        .select(MEMBER_FIELDS, { count: "exact" })
        .is("deleted_at", null)
        .eq("is_banned", false);

    if (category === "recent") {
      const from = (page - 1) * pageSize;
      const { data, error, count } = await base()
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) { console.error("[API] discover", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
      return NextResponse.json({
        members: await annotate(supabase, user?.id, (data ?? []) as unknown as MemberRow[]),
        total: count ?? 0,
        page,
      });
    }

    const { data, error } = await base().order("created_at", { ascending: false }).limit(300);
    if (error) { console.error("[API] discover", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }

    const rows = (data ?? []) as unknown as MemberRow[];
    let ordered: MemberRow[];

    if (category === "active") {
      const rank = await activeRanking(supabase);
      ordered = [...rows].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
    } else {
      // suggested: most followed members first
      const counts = await followerRanking(supabase);
      ordered = [...rows].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
    }

    const from = (page - 1) * pageSize;
    return NextResponse.json({
      members: await annotate(supabase, user?.id, ordered.slice(from, from + pageSize)),
      total: ordered.length,
      page,
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
