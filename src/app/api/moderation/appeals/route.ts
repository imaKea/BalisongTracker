import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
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

    const { data } = await supabase
      .from("appeals")
      .select(
        "*, profiles!appeals_user_id_fkey(display_name, username)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    return NextResponse.json({ appeals: data ?? [] });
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

    const { reason, evidence } = await request.json();

    if (!reason) {
      return NextResponse.json({ error: "missingReason" }, { status: 400 });
    }

    // Prevent repeated spam appeals - check recent appeals
    const { count } = await supabase
      .from("appeals")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    if (count && count >= 3) {
      return NextResponse.json(
        { error: "tooManyAppeals" },
        { status: 429 }
      );
    }

    const { data, error } = await supabase
      .from("appeals")
      .insert({
        user_id: user.id,
        reason,
        evidence: evidence || null,
        status: "pending",
        resolved_at: null,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, appeal: data });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}