import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  AdminTricksClient,
  type AdminTrickRow,
} from "@/components/admin/AdminTricksClient";
import type { TrickCategoryInfo } from "@/components/tricks/TrickLibraryClient";

export default async function AdminTricksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { profile } = await getCurrentUserAndProfile();
  const isAdmin = profile?.role === "admin";
  const admin = createAdminSupabaseClient();

  let tricks: AdminTrickRow[] = [];
  let categories: TrickCategoryInfo[] = [];

  if (admin) {
    const [trRes, catRes] = await Promise.all([
      admin
        .from("tricks")
        .select(
          "id, slug, name_en, name_vi, category, description_en, description_vi, youtube_url, video_url, video_platform, video_embed_url, video_credit_name, video_credit_url, sort_order, status"
        )
        .is("deleted_at", null)
        .order("category", { ascending: true })
        .order("sort_order", { ascending: true }),
      admin
        .from("trick_categories")
        .select("*")
        .order("sort_order", { ascending: true }),
    ]);

    if (trRes.data) tricks = trRes.data as AdminTrickRow[];
    if (catRes.data) categories = catRes.data as TrickCategoryInfo[];
  }

  return (
    <AdminTricksClient
      tricks={tricks}
      categories={categories}
      isAdmin={isAdmin}
    />
  );
}
