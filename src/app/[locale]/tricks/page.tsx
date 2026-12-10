import { setRequestLocale } from "next-intl/server";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  TrickLibraryClient,
  type TrickCategoryInfo,
  type TrickListItem,
} from "@/components/tricks/TrickLibraryClient";
import type { ProgressStatus } from "@/components/tricks/TrickProgressSelector";

/**
 * Public trick catalog (categories + published tricks) shared by every
 * visitor, cached across requests with time-based revalidation.
 * No request data (cookies/headers) inside.
 */
const getCachedTrickCatalog = unstable_cache(
  async (): Promise<{ categories: TrickCategoryInfo[]; tricks: TrickListItem[] }> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      return { categories: [], tricks: [] };
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [catRes, tricksRes] = await Promise.all([
      supabase
        .from("trick_categories")
        .select("*")
        .order("sort_order", { ascending: true }),
      supabase
        .from("tricks")
        .select("id, slug, name_en, name_vi, category, youtube_url, video_url, video_platform, video_embed_url, image_url, sort_order")
        .eq("status", "published")
        .is("deleted_at", null)
        .order("sort_order", { ascending: true }),
    ]);

    return {
      categories: (catRes.data ?? []) as TrickCategoryInfo[],
      tricks: (tricksRes.data ?? []) as TrickListItem[],
    };
  },
  ["trick-catalog"],
  { revalidate: 60, tags: ["trick-catalog", "tricks"] }
);

export default async function TricksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [{ userId }, { categories, tricks }] = await Promise.all([
    getCurrentUserAndProfile(),
    getCachedTrickCatalog(),
  ]);

  const progressMap: Record<string, ProgressStatus> = {};

  if (userId) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data: progRows } = await supabase
        .from("user_trick_progress")
        .select("trick_id, status")
        .eq("user_id", userId);

      for (const row of progRows ?? []) {
        progressMap[row.trick_id] = row.status as ProgressStatus;
      }
    }
  }

  return (
    <div className="site-container py-10 md:py-14">
      <TrickLibraryClient
        categories={categories}
        tricks={tricks}
        progressMap={progressMap}
        isAuthenticated={Boolean(userId)}
      />
    </div>
  );
}
