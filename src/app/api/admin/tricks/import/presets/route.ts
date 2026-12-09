import { NextResponse } from "next/server";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { searchParams } = new URL(request.url);
  const sheetId = searchParams.get("sheetId");
  if (!sheetId) {
    return NextResponse.json({ presets: [] });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ presets: [] });
  }

  const { data } = await admin
    .from("import_presets")
    .select("*")
    .eq("sheet_id", sheetId);

  return NextResponse.json({ presets: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json();
  const { sheetId, tabName, mapping, categoryOverride } = body;
  if (!sheetId || !tabName) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  await admin.from("import_presets").upsert(
    {
      sheet_id: sheetId,
      tab_name: tabName,
      mapping: mapping ?? {},
      category_override: categoryOverride ?? null,
      updated_by: guard.profile.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "sheet_id,tab_name" }
  );

  return NextResponse.json({ ok: true });
}
