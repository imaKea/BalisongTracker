import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("account_requests")
    .select("id, kind, status, created_at, completed_at, error")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) { console.error("[API] requests", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  return NextResponse.json({ requests: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "serverError" }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const kind = body.kind;
  if (kind !== "export" && kind !== "delete") {
    return NextResponse.json({ error: "invalidKind" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("account_requests")
    .insert({ user_id: user.id, kind, status: "pending" })
    .select()
    .single();
  if (error) { console.error("[API] requests", error.message); return NextResponse.json({ error: "serverError" }, { status: 500 }); }
  return NextResponse.json({ ok: true, request: data });
}
