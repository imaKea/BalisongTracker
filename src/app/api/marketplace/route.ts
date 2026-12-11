import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import {
  createListingSchema,
  findBlockedKeyword,
  isAccountOldEnoughForPosting,
} from "@/lib/validations/phase4";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/utils";
import { validateImageUpload } from "@/lib/images/validate";

const MAX_LISTING_IMAGES = 5;

export async function POST(request: Request) {
  try {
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

    const rl = await checkRateLimit(`listing_create:${user.id}`, 10, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, country_code, created_at, is_banned, is_suspended, deleted_at")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.deleted_at || profile.is_banned || profile.is_suspended) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const formData = await request.formData();
    const rawPayload = {
      title: String(formData.get("title") || ""),
      type: String(formData.get("type") || "sell"),
      balisongId: String(formData.get("balisongId") || ""),
      customItemName: String(formData.get("customItemName") || ""),
      condition: String(formData.get("condition") || "used"),
      isClone: formData.get("isClone") === "true",
      price: formData.get("price") ? Number(formData.get("price")) : null,
      currency: String(formData.get("currency") || "USD"),
      description: String(formData.get("description") || ""),
      shippingOption: String(formData.get("shippingOption") || "domestic"),
      contactMethod: String(formData.get("contactMethod") || "discord"),
      contactValue: String(formData.get("contactValue") || ""),
      confirmRules: formData.get("confirmRules") === "true",
    };

    const parsed = createListingSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }

    const d = parsed.data;

    // Fetch site_settings for delay & expiry
    const { data: settingsRows } = await admin
      .from("site_settings")
      .select("key, value")
      .in("key", ["new_account_posting_delay_days", "listing_expiry_days"]);

    const settingsMap = new Map(
      (settingsRows ?? []).map((s) => [s.key, Number(s.value)])
    );
    const delayDays = settingsMap.get("new_account_posting_delay_days") ?? 3;
    const expiryDays = settingsMap.get("listing_expiry_days") ?? 45;

    if (
      (d.type === "sell" || d.type === "trade") &&
      !isAccountOldEnoughForPosting(profile.created_at, delayDays)
    ) {
      return NextResponse.json(
        { error: "accountTooNew", delayDays },
        { status: 403 }
      );
    }

    // Blocked keywords check
    const { data: kwRows } = await admin
      .from("blocked_keywords")
      .select("keyword");
    const keywords = (kwRows ?? []).map((k) => k.keyword);
    const matchedKw = findBlockedKeyword(
      `${d.title} ${d.description} ${d.customItemName || ""}`,
      keywords
    );

    const status = matchedKw ? "pending" : "active";
    const expiresAt = new Date(
      Date.now() + expiryDays * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data: listing, error: insertError } = await admin
      .from("listings")
      .insert({
        seller_id: user.id,
        title: sanitizeText(d.title),
        type: d.type,
        balisong_id: d.balisongId || null,
        custom_item_name: d.customItemName
          ? sanitizeText(d.customItemName)
          : null,
        condition: d.condition,
        is_clone: d.isClone,
        price: d.type === "trade" ? null : d.price ?? null,
        currency: d.currency,
        description: sanitizeText(d.description),
        country_code: profile.country_code || "US",
        shipping_option: d.shippingOption,
        contact_method: d.contactMethod,
        contact_value: sanitizeText(d.contactValue),
        status,
        flagged_reason: matchedKw ? `Matched keyword: ${matchedKw}` : null,
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (insertError || !listing) {
      console.error("[marketplace] insert listing failed", insertError);
      return NextResponse.json({ error: insertError?.message || "failed" }, { status: 500 });
    }

    // Notify users who have this balisong in their wishlist
    if (status === "active" && d.balisongId) {
      const { data: wishers } = await admin
        .from("user_collection")
        .select("user_id")
        .eq("balisong_id", d.balisongId)
        .eq("list_type", "wishlist")
        .neq("user_id", user.id);

      if (wishers && wishers.length > 0) {
        const uniqueIds = Array.from(new Set(wishers.map((w) => w.user_id)));
        await admin.from("notifications").insert(
          uniqueIds.map((uid) => ({
            user_id: uid,
            type: "wishlist_match",
            title_en: `Wishlist item listed: ${sanitizeText(d.title)}`,
            title_vi: `Món trong Wishlist vừa được đăng: ${sanitizeText(d.title)}`,
            link_url: `/marketplace/${listing.id}`,
          }))
        );
      }
    }

    // Upload up to 5 images
    const files = formData
      .getAll("images")
      .filter((f): f is File => f instanceof File && f.size > 0)
      .slice(0, MAX_LISTING_IMAGES);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const buffer = Buffer.from(await file.arrayBuffer());
      const valid = validateImageUpload(file, buffer, 1024 * 1024);
      if (!valid.ok) continue;
      const storagePath = `${user.id}/${listing.id}/${i}-${Date.now()}.${valid.ext}`;
      const { error: upErr } = await admin.storage
        .from("listings")
        .upload(storagePath, buffer, {
          contentType: valid.mime,
          upsert: false,
        });
      if (!upErr) {
        const { data: pub } = admin.storage
          .from("listings")
          .getPublicUrl(storagePath);
        await admin.from("listing_images").insert({
          listing_id: listing.id,
          url: pub.publicUrl,
          storage_path: storagePath,
          sort_order: i,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      id: listing.id,
      status,
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
