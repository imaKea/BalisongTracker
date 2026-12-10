import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    const admin = createAdminSupabaseClient();
    if (!supabase || !admin) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`account_delete:${user.id}`, 3, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    // Anonymize profile while keeping reviews intact as "deleted user"
    const { error } = await admin
      .from("profiles")
      .update({
        display_name: null,
        bio: null,
        country_code: null,
        show_collection: false,
        show_trick_progress: false,
        deleted_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    await supabase.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
