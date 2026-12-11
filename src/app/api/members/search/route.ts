import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query") || "";
    const page = searchParams.get("page") || "1";
    const pageSize = 20;

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    // Build search conditions - search by username or display name
    let condition = supabase.from("profiles").select("id, display_name, username, country_code, avatar_url, created_at, is_verified", { count: "exact" });

    // Strip PostgREST filter syntax so user input cannot change the query.
    const safeQuery = query.replace(/[%_,()*\\]/g, " ").trim();
    if (safeQuery) {
      condition = condition.or(`display_name.ilike.%${safeQuery}%,username.ilike.%${safeQuery}%`);
    }

    // Filter: only public profiles (not banned, not suspended, deleted_at is null)
    condition = condition.is("deleted_at", null).eq("is_banned", false);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: blocks } = await supabase.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);
      const blockedIds = (blocks ?? []).map((b) => b.blocker_id === user.id ? b.blocked_id : b.blocker_id);
      if (blockedIds.length) condition = condition.not("id", "in", "(" + blockedIds.join(",") + ")");
    }

    // Pagination
    const from = (Number(page) - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, count } = await condition
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = ((data || []) as unknown as MemberRow[]).filter((p) => p.id !== user?.id);
    let followingIds: string[] = [];
    if (user && rows.length) {
      const { data: follows } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", user.id)
        .in("following_id", rows.map((p) => p.id));
      followingIds = (follows ?? []).map((f) => f.following_id);
    }

    // Format member data
    type MemberRow = {
      id: string;
      display_name: string | null;
      username: string | null;
      country_code: string | null;
      avatar_url: string | null;
      created_at: string;
      is_verified: boolean | null;
      show_collection?: boolean | null;
      show_trick_progress?: boolean | null;
    };
    const members = rows.map((p) => ({
      id: p.id,
      display_name: p.display_name,
      username: p.username || null,
      country_code: p.country_code,
      avatar_url: p.avatar_url || null,
      joined_at: p.created_at,
      is_verified: p.is_verified,
      is_following: followingIds.includes(p.id),
      show_collection: p.show_collection,
      show_trick_progress: p.show_trick_progress,
    }));

    return NextResponse.json({
      members,
      total: count || 0,
      page: Number(page),
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}