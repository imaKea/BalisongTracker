import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  AdminMarketplaceClient,
  type AdminListingRow,
} from "@/components/admin/AdminMarketplaceClient";

export default async function AdminMarketplacePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const admin = createAdminSupabaseClient();
  let listings: AdminListingRow[] = [];

  if (admin) {
    const { data } = await admin
      .from("listings")
      .select("id, title, type, status, flagged_reason, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (data) listings = data as AdminListingRow[];
  }

  return <AdminMarketplaceClient listings={listings} />;
}
