import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ ok: true, db: "unconfigured" });
  }

  const { error } = await admin
    .from("site_settings")
    .select("key")
    .limit(1);

  if (error) {
    return NextResponse.json(
      { ok: false, db: "error" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    db: "connected",
    ts: new Date().toISOString(),
  });
}
