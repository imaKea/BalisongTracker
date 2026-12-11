
export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await supabase
    .from("blocks")
    .select("blocked_id, created_at, profiles!blocks_blocked_id_fkey(display_name, username, avatar_url)")
    .eq("blocker_id", user.id)
    .order("created_at", { ascending: false });
  if (error) { console.error("[API] blocks", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  const blocked = (data ?? []).map((r) => ({
    id: r.blocked_id,
    created_at: r.created_at,
    profile: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
  }));
  return NextResponse.json({ blocked });
}
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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

    const { blockedId } = await request.json();

    if (!blockedId) {
      return NextResponse.json({ error: "missingBlockedId" }, { status: 400 });
    }

    // Prevent self-block
    if (blockedId === user.id) {
      return NextResponse.json({ error: "cannotBlockSelf" }, { status: 400 });
    }

    // Check if already blocked
    const { data: existing } = await supabase
      .from("blocks")
      .select("*")
      .eq("blocker_id", user.id)
      .eq("blocked_id", blockedId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: "alreadyBlocked" }, { status: 409 });
    }

    // Create block relationship
    const { error } = await supabase
      .from("blocks")
      .insert({
        blocker_id: user.id,
        blocked_id: blockedId,
      });

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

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

    const { blockedId } = await request.json();

    if (!blockedId) {
      return NextResponse.json({ error: "missingBlockedId" }, { status: 400 });
    }

    // Remove block relationship
    const { error } = await supabase
      .from("blocks")
      .delete()
      .eq("blocker_id", user.id)
      .eq("blocked_id", blockedId);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}