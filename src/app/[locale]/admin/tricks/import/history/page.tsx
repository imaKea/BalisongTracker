import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  ImportHistoryClient,
  type ImportBatchRow,
} from "@/components/admin/ImportHistoryClient";

export default async function ImportHistoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { profile } = await getCurrentUserAndProfile();
  if (profile?.role !== "admin") {
    redirect(`/${locale}/admin/tricks`);
  }

  const admin = createAdminSupabaseClient();
  let batches: ImportBatchRow[] = [];
  if (admin) {
    const { data } = await admin
      .from("import_batches")
      .select(
        "id, source_type, tab_names, created_count, updated_count, skipped_count, created_at, reverted_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) batches = data as ImportBatchRow[];
  }

  return <ImportHistoryClient batches={batches} />;
}
