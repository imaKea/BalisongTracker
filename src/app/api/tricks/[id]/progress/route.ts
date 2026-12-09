import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { trickProgressSchema } from "@/lib/validations/phase2";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: trickId } = await context.params;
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

    const body = await request.json();
    const parsed = trickProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidStatus" }, { status: 400 });
    }

    if (parsed.data.status === "not_started") {
      const { error } = await supabase
        .from("user_trick_progress")
        .delete()
        .eq("user_id", user.id)
        .eq("trick_id", trickId);

      if (error) {
        return NextResponse.json({ error: "failed" }, { status: 500 });
      }
      return NextResponse.json({ ok: true, status: "not_started" });
    }

    const { error } = await supabase.from("user_trick_progress").upsert(
      {
        user_id: user.id,
        trick_id: trickId,
        status: parsed.data.status,
      },
      { onConflict: "user_id,trick_id" }
    );

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, status: parsed.data.status });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
