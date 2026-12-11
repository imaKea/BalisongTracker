import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

const actionSchema = z.object({
  action: z.enum(["mark_sold", "confirm_purchase", "renew", "delete"]),
  buyerUsername: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`listing_action:${user.id}`, 30, 3600);
  if (!rl.allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const { data: listing } = await supabase
    .from("listings")
    .select("id, seller_id, buyer_id, buyer_confirmed, status")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!listing) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { action, buyerUsername } = parsed.data;

  if (action === "confirm_purchase") {
    const canConfirm = (listing.status === "pending" || listing.status === "active" || (listing.status === "sold" && !listing.buyer_confirmed)) && listing.buyer_id === user.id && !listing.buyer_confirmed;
    if (!canConfirm) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    const { error } = await admin
      .from("listings")
      .update({ buyer_confirmed: true, status: "sold", sold_at: new Date().toISOString() })
      .eq("id", id)
      .eq("buyer_id", user.id);
    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (listing.seller_id !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (action === "mark_sold") {
    const canSetBuyer = (listing.status === "sold" && !listing.buyer_id) || listing.status === "pending" || listing.status === "active";
    if (!canSetBuyer) {
      return NextResponse.json({ error: "invalidState" }, { status: 409 });
    }
    let buyerId: string | null = null;
    if (buyerUsername) {
      const { data: buyer } = await admin
        .from("profiles")
        .select("id")
        .or(`display_name.ilike.${buyerUsername},username.ilike.${buyerUsername}`)
        .is("deleted_at", null)
        .maybeSingle();
      if (!buyer) {
        return NextResponse.json({ error: "buyerNotFound" }, { status: 404 });
      }
      if (buyer.id === user.id) {
        return NextResponse.json({ error: "invalidBuyer" }, { status: 400 });
      }
      buyerId = buyer.id;
    }

    // Buyer/sale state is server-assigned (guard_listing_fields), so this
    // validated transition writes through the service_role client.
    const { error } = await admin
      .from("listings")
      .update({
        status: "active",
        buyer_id: buyerId,
        buyer_confirmed: false,
        sold_at: null,
      })
      .eq("id", id)
      .eq("seller_id", user.id);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    if (buyerId) {
      await admin.from("notifications").insert({
        user_id: buyerId,
        actor_id: user.id,
        type: "marketplace",
        title_vi: "Yêu cầu xác nhận mua hàng",
        title_en: "Purchase confirmation request",
        body_vi: "Người bán đã gửi yêu cầu xác nhận mua. Mở listing và bấm Confirm purchase để hoàn tất.",
        body_en: "Seller sent a purchase confirmation request. Open the listing and confirm purchase to complete the sale.",
        link_url: `/marketplace/${id}`,
      });
    }

    return NextResponse.json({ ok: true, buyerSet: !!buyerId });
  }

  if (action === "renew") {
    const { data: expSetting } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "listing_expiry_days")
      .maybeSingle();
    const days = Number(expSetting?.value ?? 45);
    const nextExpiry = new Date(
      Date.now() + days * 24 * 60 * 60 * 1000
    ).toISOString();

    await admin
      .from("listings")
      .update({
        status: "active",
        buyer_id: null,
        buyer_confirmed: false,
        sold_at: null,
        expires_at: nextExpiry,
      })
      .eq("id", id);

    return NextResponse.json({ ok: true });
  }

  // Delete: soft-delete listing and remove Storage images to save free-tier space
  const { data: imgs } = await admin
    .from("listing_images")
    .select("storage_path")
    .eq("listing_id", id);

  const paths = (imgs ?? [])
    .map((i) => i.storage_path)
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    await admin.storage.from("listings").remove(paths);
  }

  await admin
    .from("listings")
    .update({ deleted_at: new Date().toISOString(), status: "hidden" })
    .eq("id", id);

  return NextResponse.json({ ok: true });
}
