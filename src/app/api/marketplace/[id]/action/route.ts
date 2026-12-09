import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

const actionSchema = z.object({
  action: z.enum(["mark_sold", "renew", "delete"]),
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

  const { data: listing } = await supabase
    .from("listings")
    .select("id, seller_id")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!listing || listing.seller_id !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { action, buyerUsername } = parsed.data;

  if (action === "mark_sold") {
    let buyerId: string | null = null;
    if (buyerUsername) {
      const { data: buyer } = await admin
        .from("profiles")
        .select("id")
        .ilike("display_name", buyerUsername)
        .is("deleted_at", null)
        .maybeSingle();
      if (!buyer) {
        return NextResponse.json({ error: "buyerNotFound" }, { status: 404 });
      }
      buyerId = buyer.id;
    }

    await supabase
      .from("listings")
      .update({
        status: "sold",
        buyer_id: buyerId,
        sold_at: new Date().toISOString(),
      })
      .eq("id", id);

    return NextResponse.json({ ok: true });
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

    await supabase
      .from("listings")
      .update({ status: "active", expires_at: nextExpiry })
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

  await supabase
    .from("listings")
    .update({ deleted_at: new Date().toISOString(), status: "hidden" })
    .eq("id", id);

  return NextResponse.json({ ok: true });
}
