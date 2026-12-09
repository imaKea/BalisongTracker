import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOnly, requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeText } from "@/lib/utils";

const userActionSchema = z.object({
  userId: z.string().uuid(),
  action: z.enum([
    "verify",
    "unverify",
    "suspend_7d",
    "unsuspend",
    "ban",
    "unban",
    "set_role",
    "delete",
    "update_profile",
  ]),
  role: z.enum(["user", "moderator", "admin"]).optional(),
  reason: z.string().trim().max(500).optional(),
  displayName: z.string().trim().min(3).max(24).optional(),
  countryCode: z.string().trim().max(2).optional(),
});

const ADMIN_ONLY_ACTIONS = new Set(["ban", "unban", "set_role", "delete"]);

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = userActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { userId, action, role, reason } = parsed.data;

  const guard = ADMIN_ONLY_ACTIONS.has(action)
    ? await requireAdminOnly()
    : await requireAdminOrMod();

  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  if (userId === guard.profile.id && (action === "ban" || action === "delete" || action === "set_role")) {
    return NextResponse.json({ error: "cannotModifySelf" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  let updatePayload: Record<string, unknown> = {};
  switch (action) {
    case "verify":
      updatePayload = { is_verified: true };
      break;
    case "unverify":
      updatePayload = { is_verified: false };
      break;
    case "suspend_7d":
      updatePayload = {
        is_suspended: true,
        suspended_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };
      break;
    case "unsuspend":
      updatePayload = { is_suspended: false, suspended_until: null };
      break;
    case "ban":
      updatePayload = {
        is_banned: true,
        ban_reason: reason ? sanitizeText(reason) : "Banned by admin",
      };
      break;
    case "unban":
      updatePayload = { is_banned: false, ban_reason: null };
      break;
    case "set_role":
      if (!role) {
        return NextResponse.json({ error: "missingRole" }, { status: 400 });
      }
      updatePayload = { role };
      break;
    case "delete":
      updatePayload = {
        display_name: null,
        bio: null,
        country_code: null,
        deleted_at: new Date().toISOString(),
      };
      break;
    case "update_profile":
      updatePayload = {
        ...(parsed.data.displayName ? { display_name: parsed.data.displayName } : {}),
        ...(parsed.data.countryCode ? { country_code: parsed.data.countryCode.toUpperCase() } : {}),
      };
      break;
  }

  const { error } = await admin
    .from("profiles")
    .update(updatePayload)
    .eq("id", userId);

  if (error) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  await recordAuditLog({
    actorId: guard.profile.id,
    action: `users.${action}`,
    targetTable: "profiles",
    targetId: userId,
    afterData: updatePayload,
    reason: reason ?? null,
  });

  return NextResponse.json({ ok: true });
}
