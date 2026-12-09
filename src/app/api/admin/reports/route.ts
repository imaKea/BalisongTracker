import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeText } from "@/lib/utils";

const schema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "in_progress", "resolved"]),
  internalNotes: z.string().trim().max(2000).optional(),
  resolutionAction: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const guard = await requireAdminOrMod();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const { id, status, internalNotes, resolutionAction } = parsed.data;
  await admin
    .from("reports")
    .update({
      status,
      assignee_id: guard.profile.id,
      internal_notes: internalNotes ? sanitizeText(internalNotes) : null,
      resolution_action: resolutionAction
        ? sanitizeText(resolutionAction)
        : null,
      resolved_at: status === "resolved" ? new Date().toISOString() : null,
    })
    .eq("id", id);

  await recordAuditLog({
    actorId: guard.profile.id,
    action: `reports.${status}`,
    targetTable: "reports",
    targetId: id,
  });

  return NextResponse.json({ ok: true });
}
