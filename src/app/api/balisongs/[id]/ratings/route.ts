import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });

  const { data } = await supabase
    .from("balisong_ratings")
    .select("id, rating, comment, created_at, profiles!balisong_ratings_user_id_fkey(display_name, username, avatar_url)")
    .eq("balisong_id", id)
    .order("created_at", { ascending: false })
    .limit(50);

  const rows = (data ?? []).map((r) => ({
    ...r,
    profile: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
  }));
  const avg = rows.length ? rows.reduce((s, r) => s + r.rating, 0) / rows.length : null;
  return NextResponse.json({ ratings: rows, average: avg, count: rows.length });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "invalidRating" }, { status: 400 });
  }
  const comment = typeof body.comment === "string" ? body.comment.slice(0, 2000) : null;

  const { data, error } = await supabase
    .from("balisong_ratings")
    .upsert({ balisong_id: id, user_id: user.id, rating, comment, updated_at: new Date().toISOString() }, { onConflict: "balisong_id,user_id" })
    .select()
    .single();
  if (error) { console.error("[API] ratings", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  return NextResponse.json({ ok: true, rating: data });
}
