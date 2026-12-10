import { setRequestLocale } from "next-intl/server";
import { createServerSupabaseClient, createAdminSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  MarketplaceClient,
  type MarketplaceListingItem,
} from "@/components/marketplace/MarketplaceClient";

export default async function MarketplacePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createServerSupabaseClient();
  const { userId } = await getCurrentUserAndProfile();
  let listings: MarketplaceListingItem[] = [];

  if (supabase) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin
        .from("listings")
        .update({ status: "expired" })
        .in("status", ["active", "pending"])
        .is("deleted_at", null)
        .lte("expires_at", new Date().toISOString());
    }

    const { data } = await supabase
      .from("listings")
      .select(
        "id, title, type, condition, is_clone, price, currency, country_code, created_at, seller:profiles!listings_seller_id_fkey(display_name, is_verified), images:listing_images(url, sort_order)"
      )
      .eq("status", "active")
      .is("deleted_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (data) {
      listings = data.map((r) => {
        const seller = Array.isArray(r.seller) ? r.seller[0] ?? null : r.seller;
        const imgs = Array.isArray(r.images) ? r.images : [];
        const sorted = [...imgs].sort((a, b) => a.sort_order - b.sort_order);
        return {
          id: r.id,
          title: r.title,
          type: r.type,
          condition: r.condition,
          is_clone: r.is_clone,
          price: r.price,
          currency: r.currency,
          country_code: r.country_code,
          created_at: r.created_at,
          seller,
          primary_image_url: sorted[0]?.url ?? null,
        };
      }) as MarketplaceListingItem[];
    }
  }

  return (
    <div className="site-container py-10 md:py-14">
      <MarketplaceClient
        listings={listings}
        isAuthenticated={Boolean(userId)}
      />
    </div>
  );
}
