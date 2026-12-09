import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";

export default async function AdminSettingsPage({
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
  let delayDays = 3;
  let expiryDays = 45;
  let regEnabled = true;
  let keywords: { id: string; keyword: string }[] = [];

  if (admin) {
    const [sRes, kRes] = await Promise.all([
      admin.from("site_settings").select("key, value"),
      admin
        .from("blocked_keywords")
        .select("id, keyword")
        .order("keyword", { ascending: true }),
    ]);

    for (const row of sRes.data ?? []) {
      if (row.key === "new_account_posting_delay_days")
        delayDays = Number(row.value);
      if (row.key === "listing_expiry_days") expiryDays = Number(row.value);
      if (row.key === "registration_enabled") regEnabled = Boolean(row.value);
    }
    if (kRes.data) keywords = kRes.data;
  }

  return (
    <AdminSettingsClient
      initialDelayDays={delayDays}
      initialExpiryDays={expiryDays}
      initialRegEnabled={regEnabled}
      keywords={keywords}
    />
  );
}
