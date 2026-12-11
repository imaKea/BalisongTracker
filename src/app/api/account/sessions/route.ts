import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * There is no reliable per-session listing in the current Supabase setup
 * (admin.listSessions is not exposed by this project's auth server, and
 * guessing "current" by comparing timestamps was wrong). The supported
 * operation is revoking every OTHER session while keeping this one:
 * signOut({ scope: "others" }).
 */
export async function DELETE() {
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

    const rl = await checkRateLimit(`session_revoke:${user.id}`, 10, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const { error } = await supabase.auth.signOut({ scope: "others" });
    if (error) {
      console.error("[SESSIONS] signOut others failed:", error.message);
      return NextResponse.json({ error: "revokeFailed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
