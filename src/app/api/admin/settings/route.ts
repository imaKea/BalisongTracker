import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

const settingsSchema = z.object({
  action: z.literal("save_settings"),
  newAccountPostingDelayDays: z.number().int().min(0).max(90),
  listingExpiryDays: z.number().int().min(1).max(365),
  registrationEnabled: z.boolean(),
});

const keywordSchema = z.object({
  action: z.enum(["add_keyword", "delete_keyword"]),
  keyword: z.string().trim().min(2).max(100).optional(),
  id: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const body = await request.json();

  if (body?.action === "save_settings") {
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const {
      newAccountPostingDelayDays,
      listingExpiryDays,
      registrationEnabled,
    } = parsed.data;

    await admin.from("site_settings").upsert([
      {
        key: "new_account_posting_delay_days",
        value: newAccountPostingDelayDays,
      },
      { key: "listing_expiry_days", value: listingExpiryDays },
      { key: "registration_enabled", value: registrationEnabled },
    ]);

    await recordAuditLog({
      actorId: guard.profile.id,
      action: "settings.update",
      targetTable: "site_settings",
      afterData: parsed.data,
    });
    return NextResponse.json({ ok: true });
  }

  const parsed = keywordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  if (parsed.data.action === "add_keyword" && parsed.data.keyword) {
    await admin
      .from("blocked_keywords")
      .insert({
        keyword: parsed.data.keyword.toLowerCase(),
        created_by: guard.profile.id,
      });
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "delete_keyword" && parsed.data.id) {
    await admin.from("blocked_keywords").delete().eq("id", parsed.data.id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "invalidInput" }, { status: 400 });
}
