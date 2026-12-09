import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { TrashClient, type TrashItem } from "@/components/admin/TrashClient";

export default async function AdminTrashPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { profile } = await getCurrentUserAndProfile();
  const isAdmin = profile?.role === "admin";
  const admin = createAdminSupabaseClient();

  const items: TrashItem[] = [];
  if (admin) {
    const [tr, ba, br] = await Promise.all([
      admin
        .from("tricks")
        .select("id, name_en, deleted_at")
        .not("deleted_at", "is", null),
      admin
        .from("balisongs")
        .select("id, name, deleted_at")
        .not("deleted_at", "is", null),
      admin
        .from("brands")
        .select("id, name, deleted_at")
        .not("deleted_at", "is", null),
    ]);

    for (const row of tr.data ?? []) {
      items.push({
        id: row.id,
        table: "tricks",
        label: row.name_en,
        deleted_at: row.deleted_at,
      });
    }
    for (const row of ba.data ?? []) {
      items.push({
        id: row.id,
        table: "balisongs",
        label: row.name,
        deleted_at: row.deleted_at,
      });
    }
    for (const row of br.data ?? []) {
      items.push({
        id: row.id,
        table: "brands",
        label: row.name,
        deleted_at: row.deleted_at,
      });
    }

    items.sort(
      (a, b) =>
        new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime()
    );
  }

  return <TrashClient items={items} isAdmin={isAdmin} />;
}
