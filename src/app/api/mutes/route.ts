
export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await supabase
    .from("mutes")
    .select("muted_id, created_at, profiles!mutes_muted_id_fkey(display_name, username, avatar_url)")
    .eq("muter_id", user.id)
    .order("created_at", { ascending: false });
  if (error) { console.error("[API] mutes", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  const muted = (data ?? []).map((r) => ({
    id: r.muted_id,
    created_at: r.created_at,
    profile: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
  }));
  return NextResponse.json({ muted });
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

    const { mutedId } = await request.json();

    if (!mutedId) {
      return NextResponse.json({ error: "missingMutedId" }, { status: 400 });
    }

    // Prevent self-mute
    if (mutedId === user.id) {
      return NextResponse.json({ error: "cannotMuteSelf" }, { status: 400 });
    }

    // Check if already muted
    const { data: existing } = await supabase
      .from("mutes")
      .select("*")
      .eq("muter_id", user.id)
      .eq("muted_id", mutedId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: "alreadyMuted" }, { status: 409 });
    }

    // Create mute relationship
    const { error } = await supabase
      .from("mutes")
      .insert({
        muter_id: user.id,
        muted_id: mutedId,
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

    const { mutedId } = await request.json();

    if (!mutedId) {
      return NextResponse.json({ error: "missingMutedId" }, { status: 400 });
    }

    // Remove mute relationship
    const { error } = await supabase
      .from("mutes")
      .delete()
      .eq("muter_id", user.id)
      .eq("muted_id", mutedId);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}