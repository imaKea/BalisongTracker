import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function recordAuditLog(params: {
  actorId: string;
  action: string;
  targetTable: string;
  targetId?: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  reason?: string | null;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return;

  await admin.from("audit_logs").insert({
    actor_id: params.actorId,
    action: params.action,
    target_table: params.targetTable,
    target_id: params.targetId ?? null,
    before_data: params.beforeData ?? null,
    after_data: params.afterData ?? null,
    reason: params.reason ? params.reason.slice(0, 500) : null,
  });
}
