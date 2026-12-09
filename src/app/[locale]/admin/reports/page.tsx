import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  AdminReportsClient,
  type AdminReportRow,
} from "@/components/admin/AdminReportsClient";

export default async function AdminReportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const admin = createAdminSupabaseClient();
  let rows: AdminReportRow[] = [];

  if (admin) {
    const { data } = await admin
      .from("reports")
      .select("id, target_type, target_id, reason, status, created_at")
      .order("created_at", { ascending: false });
    if (data) rows = data as AdminReportRow[];
  }

  return <AdminReportsClient rows={rows} />;
}
