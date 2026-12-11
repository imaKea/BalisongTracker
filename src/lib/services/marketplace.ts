import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import {
  createListingSchema,
  findBlockedKeyword,
  isAccountOldEnoughForPosting,
} from "@/lib/validations/phase4";
import { sanitizeText } from "@/lib/utils";
import { validateImageUpload } from "@/lib/images/validate";

export type CreateListingResult =
  | { ok: true; id: string; status: string }
  | { ok: false; error: string; status: number; extra?: Record<string, unknown> };

type CreateListingInput = z.infer<typeof createListingSchema>;

export interface ListingProfile {
  id: string;
  country_code: string | null;
  created_at: string;
}

const MAX_LISTING_IMAGES = 5;

/**
 * Marketplace listing creation business logic, extracted from the route
 * handler: posting-delay rule, blocked-keyword screening, insert,
 * wishlist notifications and image uploads. The route handler retains
 * authentication, rate limiting, profile loading and input parsing.
 */
export async function createListing(
  admin: SupabaseClient,
  user: { id: string },
  profile: ListingProfile,
  data: CreateListingInput,
  formData: FormData,
): Promise<CreateListingResult> {
  const { data: settingsRows } = await admin
    .from("site_settings")
    .select("key, value")
    .in("key", ["new_account_posting_delay_days", "listing_expiry_days"]);

  const settingsMap = new Map(
    (settingsRows ?? []).map((s) => [s.key, Number(s.value)]),
  );
  const delayDays = settingsMap.get("new_account_posting_delay_days") ?? 3;
  const expiryDays = settingsMap.get("listing_expiry_days") ?? 45;

  if (
    (data.type === "sell" || data.type === "trade") &&
    !isAccountOldEnoughForPosting(profile.created_at, delayDays)
  ) {
    return {
      ok: false,
      error: "accountTooNew",
      status: 403,
      extra: { delayDays },
    };
  }

  const { data: kwRows } = await admin
    .from("blocked_keywords")
    .select("keyword");
  const keywords = (kwRows ?? []).map((k) => k.keyword);
  const matchedKw = findBlockedKeyword(
    `${data.title} ${data.description} ${data.customItemName || ""}`,
    keywords,
  );

  const status = matchedKw ? "pending" : "active";
  const expiresAt = new Date(
    Date.now() + expiryDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data: listing, error: insertError } = await admin
    .from("listings")
    .insert({
      seller_id: user.id,
      title: sanitizeText(data.title),
      type: data.type,
      balisong_id: data.balisongId || null,
      custom_item_name: data.customItemName
        ? sanitizeText(data.customItemName)
        : null,
      condition: data.condition,
      is_clone: data.isClone,
      price: data.type === "trade" ? null : data.price ?? null,
      currency: data.currency,
      description: sanitizeText(data.description),
      country_code: profile.country_code || "US",
      shipping_option: data.shippingOption,
      contact_method: data.contactMethod,
      contact_value: sanitizeText(data.contactValue),
      status,
      flagged_reason: matchedKw ? `Matched keyword: ${matchedKw}` : null,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (insertError || !listing) {
    console.error("[marketplace] insert listing failed", insertError);
    return { ok: false, error: "failed", status: 500 };
  }

  // Notify users who have this balisong in their wishlist
  if (status === "active" && data.balisongId) {
    const { data: wishers } = await admin
      .from("user_collection")
      .select("user_id")
      .eq("balisong_id", data.balisongId)
      .eq("list_type", "wishlist")
      .neq("user_id", user.id);

    if (wishers && wishers.length > 0) {
      const uniqueIds = Array.from(new Set(wishers.map((w) => w.user_id)));
      await admin.from("notifications").insert(
        uniqueIds.map((uid) => ({
          user_id: uid,
          type: "wishlist_match",
          title_en: `Wishlist item listed: ${sanitizeText(data.title)}`,
          title_vi: `Món trong Wishlist vừa được đăng: ${sanitizeText(data.title)}`,
          link_url: `/marketplace/${listing.id}`,
        })),
      );
    }
  }

  // Upload up to 5 images (invalid files are skipped, as before)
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

  return { ok: true, id: listing.id as string, status };
}
