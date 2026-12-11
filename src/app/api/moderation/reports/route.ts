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

    // Only reporter-safe columns. internal_notes and assignee stay private.
    const { data } = await supabase
      .from("reports")
      .select("id, target_type, target_id, reason, status, resolution_action, resolved_at, created_at")
      .eq("reporter_id", user.id)
      .order("created_at", { ascending: false });

    const reports = (data ?? []).map((r) => ({
      ...r,
      resolution: r.resolution_action ?? null,
    }));
    return NextResponse.json({ reports });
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

    const {
      targetType,
      targetId,
      reason,
    } = await request.json();

    if (!targetType || !targetId || !reason) {
      return NextResponse.json({ error: "missingFields" }, { status: 400 });
    }

    // Validate target exists
    let targetTable = "";
    switch (targetType) {
      case "profile":
        targetTable = "profiles";
        break;
      case "listing":
        targetTable = "listings";
        break;
      case "trick":
        targetTable = "tricks";
        break;
      case "post":
        targetTable = "community_posts";
        break;
      case "comment":
        targetTable = "comments";
        break;
      case "review":
        targetTable = "reviews";
        break;
      default:
        return NextResponse.json({ error: "invalidTargetType" }, { status: 400 });
    }

    const { count } = await supabase
      .from(targetTable)
      .select("id", { count: "exact", head: true })
      .eq("id", targetId)
      .is("deleted_at", null);

    if (!count) {
      return NextResponse.json({ error: "targetNotFound" }, { status: 404 });
    }

    // Create the report
    const { data, error } = await supabase
      .from("reports")
      .insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        status: "new",
      })
      .select("id, target_type, target_id, reason, status, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, report: data });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
