import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { TrickImportClient } from "@/components/admin/TrickImportClient";
import type { ExistingTrickRef } from "@/lib/import/validator";

export default async function AdminTrickImportPage({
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
  let existingTricks: ExistingTrickRef[] = [];
  if (admin) {
    const { data } = await admin
      .from("tricks")
      .select("id, slug, name_en, name_vi, external_id")
      .is("deleted_at", null);
    if (data) existingTricks = data as ExistingTrickRef[];
  }

  const defaultSheetId =
    process.env.GOOGLE_SHEET_DEFAULT_ID ||
    "1UGHZVqFpcYKFnZUagWXDhbH8tZKOkchGanQzh7_i2GA";

  return (
    <TrickImportClient
      defaultSheetId={defaultSheetId}
      existingTricks={existingTricks}
    />
  );
}
