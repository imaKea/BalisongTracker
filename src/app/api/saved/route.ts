import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const checkType = searchParams.get("checkResourceType");
    const checkId = searchParams.get("checkResourceId");
    if (checkType && checkId) {
      const { data } = await supabase.from("saved_resources").select("resource_id").eq("user_id", user.id).eq("resource_type", checkType).eq("resource_id", checkId).maybeSingle();
      return NextResponse.json({ saved: !!data });
    }

    const { data, error } = await supabase
      .from("saved_posts")
      .select("created_at, post:community_posts(id, content, excerpt, category, created_at, author_id, profiles!author_id(display_name, username))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) { console.error("[API] saved", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }

    type SavedPostRow = { created_at: string; post: (Record<string, unknown> & { id?: string }) | null };
    const savedPosts = ((data ?? []) as unknown as SavedPostRow[])
      .filter((row) => Boolean(row.post?.id))
      .map((row) => ({ saved_at: row.created_at, ...(row.post ?? {}) }));

    const { data: resRows } = await supabase
      .from("saved_resources")
      .select("created_at, resource_type, resource_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    const trickIds = (resRows ?? []).filter((r) => r.resource_type === 'trick').map((r) => r.resource_id);
    const baliIds = (resRows ?? []).filter((r) => r.resource_type === 'balisong').map((r) => r.resource_id);
    const [tricks, balisongs] = await Promise.all([
      trickIds.length ? supabase.from('tricks').select('id,slug,name_en,name_vi,difficulty').in('id', trickIds) : Promise.resolve({data:[]}),
      baliIds.length ? supabase.from('balisongs').select('id,slug,name,brand').in('id', baliIds) : Promise.resolve({data:[]}),
    ]);
    type ResourceRow = { id: string } & Record<string, unknown>;
    const tMap = new Map<string, ResourceRow>(((tricks.data ?? []) as ResourceRow[]).map((t) => [t.id, t]));
    const bMap = new Map<string, ResourceRow>(((balisongs.data ?? []) as ResourceRow[]).map((b) => [b.id, b]));
    const savedResources = (resRows ?? []).map((r) => ({ saved_at: r.created_at, resource_type: r.resource_type, resource_id: r.resource_id, resource: r.resource_type === 'trick' ? tMap.get(r.resource_id) : bMap.get(r.resource_id) })).filter((r) => r.resource);
    return NextResponse.json({ savedPosts, savedResources });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const body = await request.json();
    const { postId, resourceType, resourceId } = body ?? {};
    if (resourceType && resourceId) {
      if (!['trick','balisong'].includes(resourceType)) return NextResponse.json({ error: "invalidType" }, { status: 400 });
      const { error } = await supabase.from("saved_resources").upsert({ user_id: user.id, resource_type: resourceType, resource_id: resourceId }, { onConflict: "user_id,resource_type,resource_id" });
      if (error) { console.error("[SAVED] resource POST error:", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
      return NextResponse.json({ ok: true });
    }
    if (!postId) return NextResponse.json({ error: "missingPostId" }, { status: 400 });
    const { error } = await supabase.from("saved_posts").upsert({ user_id: user.id, post_id: postId }, { onConflict: "user_id,post_id" });
    if (error) { console.error("[SAVED] POST error:", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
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
    const postId = searchParams.get("postId");
    const resourceType = searchParams.get("resourceType");
    const resourceId = searchParams.get("resourceId");
    if (resourceType && resourceId) {
      const { error } = await supabase.from("saved_resources").delete().eq("user_id", user.id).eq("resource_type", resourceType).eq("resource_id", resourceId);
      if (error) { console.error("[API] saved", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
      return NextResponse.json({ ok: true });
    }
    if (!postId) return NextResponse.json({ error: "missingPostId" }, { status: 400 });
    const { error } = await supabase.from("saved_posts").delete().eq("user_id", user.id).eq("post_id", postId);
    if (error) { console.error("[API] saved", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}