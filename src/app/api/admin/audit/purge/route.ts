import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

const purgeSchema = z.object({
  olderThanDays: z.number().int().min(1).max(3650),
});

export async function POST(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json();
  const parsed = purgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidDays" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const cutoff = new Date(
    Date.now() - parsed.data.olderThanDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const { error, count } = await admin
    .from("audit_logs")
    .delete({ count: "exact" })
    .lt("created_at", cutoff);

  if (error) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  await recordAuditLog({
    actorId: guard.profile.id,
    action: "audit.purge",
    targetTable: "audit_logs",
    afterData: { olderThanDays: parsed.data.olderThanDays, deletedCount: count ?? 0 },
  });

  return NextResponse.json({ ok: true, deletedCount: count ?? 0 });
}
