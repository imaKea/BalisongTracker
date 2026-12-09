import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { AuditLogClient, type AuditRow } from "@/components/admin/AuditLogClient";

export default async function AdminAuditPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { profile } = await getCurrentUserAndProfile();
  if (profile?.role !== "admin") {
    redirect(`/${locale}/admin`);
  }

  const admin = createAdminSupabaseClient();
  let rows: AuditRow[] = [];

  if (admin) {
    const { data } = await admin
      .from("audit_logs")
      .select("id, action, target_table, target_id, reason, created_at, actor:profiles(display_name)")
      .order("created_at", { ascending: false })
      .limit(200);

    rows = (data ?? []).map((r) => {
      const actor = Array.isArray(r.actor) ? r.actor[0] : r.actor;
      return {
        id: r.id,
        action: r.action,
        target_table: r.target_table,
        target_id: r.target_id,
        reason: r.reason,
        created_at: r.created_at,
        actor_name: actor?.display_name ?? null,
      };
    });
  }

  return <AuditLogClient rows={rows} />;
}
