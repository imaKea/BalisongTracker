import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  AdminUsersClient,
  type AdminUserRow,
} from "@/components/admin/AdminUsersClient";

export default async function AdminUsersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { userId, profile } = await getCurrentUserAndProfile();
  const isAdmin = profile?.role === "admin";
  const admin = createAdminSupabaseClient();

  let users: AdminUserRow[] = [];
  if (admin) {
    const { data } = await admin
      .from("profiles")
      .select(
        "id, display_name, country_code, role, is_verified, is_suspended, is_banned, created_at"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (data) users = data as AdminUserRow[];
  }

  return (
    <AdminUsersClient
      users={users}
      isAdmin={isAdmin}
      currentUserId={userId || ""}
    />
  );
}
