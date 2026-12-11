import { NextResponse } from "next/server";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createCommunityPostSchema,
  updateCommunityPostSchema,
} from "@/lib/validations/community";
import type { SupabaseClient } from "@supabase/supabase-js";

async function blockedIds(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
  const ids = new Set<string>();
  for (const r of data ?? []) { ids.add(r.blocker_id === userId ? r.blocked_id : r.blocker_id); }
  return [...ids];
}

async function mutedIds(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("mutes").select("muted_id").eq("muter_id", userId);
  return (data ?? []).map((r) => r.muted_id);
}

async function followingIds(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("follows").select("following_id").eq("follower_id", userId);
  return (data ?? []).map((r) => r.following_id);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const feedType = searchParams.get("feed") || "latest"; // latest or following
    const rawQuery = searchParams.get("query") || "";
    const searchQuery = rawQuery.replace(/[%_,()*\\]/g, " ").trim();
    const category = searchParams.get("category") || "";
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
    const pageSize = 20;
    const from = (page - 1) * pageSize;

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const base = () => {
      let q = supabase
        .from("community_posts")
        .select("*", { count: "exact" })
        .eq("status", "published")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (category) q = q.eq("category", category);
      if (searchQuery) q = q.or(`content.ilike.%${searchQuery}%,excerpt.ilike.%${searchQuery}%`);
      return q;
    };

    if (!user) {
      const { data, error, count } = await base()
        .eq("visibility", "public")
        .range(from, from + pageSize - 1);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ posts: data ?? [], total: count ?? 0, page, feedType });
    }

    const [blocked, muted, followed] = await Promise.all([
      blockedIds(supabase, user.id),
      mutedIds(supabase, user.id),
      followingIds(supabase, user.id),
    ]);

    const hidden = [...new Set([...blocked, ...muted])].filter((id) => id !== user.id);
    const followedIdsList = followed.filter((id) => id !== user.id);

    let query = base();
    if (hidden.length) query = query.not("author_id", "in", `(${hidden.join(",")})`);

    if (feedType === "following") {
      query = query.in("author_id", [user.id, ...followedIdsList]);
    }

    const visibility = [`visibility.eq.public`, `author_id.eq.${user.id}`];
    if (followedIdsList.length) {
      visibility.push(`and(visibility.eq.followers,author_id.in.(${followedIdsList.join(",")}))`);
    }
    query = query.or(visibility.join(","));

    const { data, error, count } = await query.range(from, from + pageSize - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      posts: data ?? [],
      total: count ?? 0,
      page,
      feedType,
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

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

    const parsed = createCommunityPostSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "invalidInput" },
        { status: 400 },
      );
    }
    const body = parsed.data;

    // Rate limit: 5 posts per 30 minutes per user
    const rl = await checkRateLimit(`post:${user.id}`, 5, 1800);
    if (!rl.allowed) return NextResponse.json({ error: "rateLimited" }, { status: 429 });

    // Create the post
    const { data, error } = await supabase
      .from("community_posts")
      .insert({
        author_id: user.id,
        content: body.content.trim(),
        excerpt: body.excerpt?.trim() || body.content?.trim().substring(0, 100),
        category: body.category || "discussion",
        image_url: body.image_url || null,
        visibility: body.visibility || "public",
        status: body.status === "draft" ? "draft" : "published",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, post: data });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
export async function PATCH(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const parsed = updateCommunityPostSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "invalidInput" },
        { status: 400 },
      );
    }
    const body = parsed.data;
    const { data: post } = await supabase.from("community_posts").select("author_id").eq("id", body.id).single();
    if (!post || post.author_id !== user.id) return NextResponse.json({ error: "unauthorized" }, { status: 403 });
    const patch: Record<string, unknown> = { content: body.content.trim(), excerpt: body.content.trim().substring(0, 100) };
    if (body.category) patch.category = body.category;
    if (body.visibility) patch.visibility = body.visibility;
    if (body.status) patch.status = body.status;
    const { error } = await supabase.from("community_posts").update(patch).eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "missingPostId" }, { status: 400 });
    const { data: post } = await supabase.from("community_posts").select("author_id").eq("id", id).single();
    if (!post || post.author_id !== user.id) return NextResponse.json({ error: "unauthorized" }, { status: 403 });
    // Soft-delete (hidden + deleted_at) is a moderation-style transition that
    // authors may only perform through this authorized route; direct REST
    // writes to those columns are blocked at the database level.
    const admin = createAdminSupabaseClient();
    if (!admin) return NextResponse.json({ error: "serverError" }, { status: 500 });
    const { error } = await admin.from("community_posts").update({ deleted_at: new Date().toISOString(), status: "hidden" }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
