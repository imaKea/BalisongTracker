import { setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  AccountClient,
  type CategoryProgressItem,
} from "@/components/account/AccountClient";
import type {
  CatalogOption,
  CollectionItemRow,
} from "@/components/account/CollectionTab";
import type { TrickCategoryKey } from "@/types/database";

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { userId, profile } = await getCurrentUserAndProfile();
  if (!userId || !profile) {
    redirect(`/${locale}/login`);
  }

  const supabase = await createServerSupabaseClient();
  const categoryProgress: CategoryProgressItem[] = [];
  let collectionItems: CollectionItemRow[] = [];
  let catalogOptions: CatalogOption[] = [];

  if (supabase) {
    const [catRes, tricksRes, progRes, colRes, baliRes] = await Promise.all([
      supabase
        .from("trick_categories")
        .select("key, name_en, name_vi, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("tricks")
        .select("id, category")
        .eq("status", "published")
        .is("deleted_at", null),
      supabase
        .from("user_trick_progress")
        .select("trick_id, status")
        .eq("user_id", userId)
        .in("status", ["landed", "mastered"]),
      supabase
        .from("user_collection")
        .select(
          "id, list_type, custom_name, notes, balisong:balisongs(id, name, slug, is_clone)"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("balisongs")
        .select("id, name")
        .eq("status", "published")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
    ]);

    if (colRes.data) {
      collectionItems = colRes.data.map((r) => ({
        ...r,
        balisong: Array.isArray(r.balisong) ? r.balisong[0] ?? null : r.balisong,
      })) as CollectionItemRow[];
    }
    if (baliRes.data) catalogOptions = baliRes.data as CatalogOption[];

    const doneIds = new Set((progRes.data ?? []).map((p) => p.trick_id));
    const totalsByCat = new Map<string, { total: number; done: number }>();

    for (const tr of tricksRes.data ?? []) {
      const curr = totalsByCat.get(tr.category) ?? { total: 0, done: 0 };
      curr.total += 1;
      if (doneIds.has(tr.id)) curr.done += 1;
      totalsByCat.set(tr.category, curr);
    }

    for (const cat of catRes.data ?? []) {
      const counts = totalsByCat.get(cat.key) ?? { total: 0, done: 0 };
      categoryProgress.push({
        key: cat.key as TrickCategoryKey,
        nameEn: cat.name_en,
        nameVi: cat.name_vi,
        total: counts.total,
        done: counts.done,
      });
    }
  }

  return (
    <div className="site-container max-w-4xl py-10 md:py-14">
      <AccountClient
        profile={profile}
        categoryProgress={categoryProgress}
        collectionItems={collectionItems}
        catalogOptions={catalogOptions}
      />
    </div>
  );
}
