import { setRequestLocale } from "next-intl/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  AdminBalisongsClient,
  type AdminBalisongRow,
  type AdminBrandRow,
} from "@/components/admin/AdminBalisongsClient";

export default async function AdminBalisongsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const admin = createAdminSupabaseClient();
  let brands: AdminBrandRow[] = [];
  let balisongs: AdminBalisongRow[] = [];

  if (admin) {
    const [brRes, baRes] = await Promise.all([
      admin
        .from("brands")
        .select("id, name, slug, website_url")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      admin
        .from("balisongs")
        .select(
          "id, brand_id, name, slug, handle_type, pivot_type, approx_price, currency, materials, description_en, description_vi, is_clone, status, brand:brands(name)",
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

    if (brRes.data) brands = brRes.data as AdminBrandRow[];
    if (baRes.data) {
      balisongs = baRes.data.map((r) => {
        const b = Array.isArray(r.brand) ? r.brand[0] : r.brand;
        return {
          id: r.id,
          brand_id: r.brand_id,
          brand_name: b?.name ?? "—",
          name: r.name,
          slug: r.slug,
          handle_type: r.handle_type,
          pivot_type: r.pivot_type,
          approx_price: r.approx_price ?? null,
          currency: r.currency ?? "USD",
          materials: r.materials ?? null,
          description_en: r.description_en,
          description_vi: r.description_vi,
          is_clone: r.is_clone,
          status: r.status,
        };
      }) as AdminBalisongRow[];
    }
  }

  return <AdminBalisongsClient brands={brands} balisongs={balisongs} />;
}
