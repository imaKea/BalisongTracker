import { setRequestLocale } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  BalisongCatalogClient,
  type BrandOption,
  type CatalogBalisongItem,
} from "@/components/balisongs/BalisongCatalogClient";

export default async function BalisongsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createServerSupabaseClient();
  let items: CatalogBalisongItem[] = [];
  let brands: BrandOption[] = [];

  if (supabase) {
    const [bRes, baRes] = await Promise.all([
      supabase
        .from("brands")
        .select("id, name")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase
        .from("balisongs")
        .select(
          "id, slug, name, handle_type, pivot_type, description_en, description_vi, materials, approx_price, currency, official_store_url, is_clone, clone_of_text, is_placeholder, created_at, brand:brands(id, name, slug), images:balisong_images(url, is_primary, sort_order)"
        )
        .eq("status", "published")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

    if (bRes.data) brands = bRes.data as BrandOption[];
    if (baRes.data) {
      items = baRes.data.map((r) => {
        const brand = Array.isArray(r.brand) ? r.brand[0] ?? null : r.brand;
        const imgs = Array.isArray(r.images) ? r.images : [];
        const sorted = [...imgs].sort((a, b) => {
          if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
          return a.sort_order - b.sort_order;
        });
        return {
          id: r.id,
          slug: r.slug,
          name: r.name,
          handle_type: r.handle_type,
          pivot_type: r.pivot_type,
          description_en: r.description_en,
          description_vi: r.description_vi,
          materials: r.materials,
          approx_price: r.approx_price,
          currency: r.currency,
          official_store_url: r.official_store_url,
          is_clone: r.is_clone,
          clone_of_text: r.clone_of_text,
          is_placeholder: r.is_placeholder,
          created_at: r.created_at,
          brand,
          primary_image_url: sorted[0]?.url ?? null,
        };
      }) as CatalogBalisongItem[];
    }
  }

  return (
    <div className="site-container py-10 md:py-14">
      <BalisongCatalogClient items={items} brands={brands} />
    </div>
  );
}
