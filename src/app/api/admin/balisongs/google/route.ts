import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import sharp from "sharp";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_IMAGES_PER_BALISONG = 5;
const MAX_IMAGE_DIMENSION = 960; // px, longest side
const WEBP_QUALITY = 60;
const MAX_IMAGE_BYTES = 220 * 1024; // ~220 KB target to protect Supabase Free (1 GB storage)

function isGoogleHostedImageUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.endsWith("googleusercontent.com") ||
      host === "docs.google.com" ||
      host.endsWith(".google.com")
    );
  } catch {
    return false;
  }
}

async function downloadAndOptimizeImage(
  sourceUrl: string,
): Promise<Buffer | null> {
  try {
    const res = await fetch(sourceUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; BalisongTracker/1.0; +https://localhost)",
        accept: "image/*,*/*;q=0.8",
      },
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (contentType && !contentType.startsWith("image/")) return null;

    const input = Buffer.from(await res.arrayBuffer());
    if (input.length === 0) return null;

    // Resize + encode to compact WebP. Step down quality if still too large.
    const qualities = [WEBP_QUALITY, 50, 40, 32];
    let out: Buffer | null = null;
    for (const quality of qualities) {
      const buf = await sharp(input, { failOn: "none" })
        .rotate() // respect EXIF orientation
        .resize({
          width: MAX_IMAGE_DIMENSION,
          height: MAX_IMAGE_DIMENSION,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality, effort: 4 })
        .toBuffer();
      out = buf;
      if (buf.length <= MAX_IMAGE_BYTES) break;
    }
    return out;
  } catch {
    return null;
  }
}

async function invalidateHomepage() {
  revalidatePath("/en/balisongs");
  revalidatePath("/vi/balisongs");
  revalidateTag("homepage", { expire: 0 });
}

type GoogleFormBalisongItem = {
  slug?: string | null;
  name?: string | null;
  brand_name?: string | null;
  handle_type?: string | null;
  pivot_type?: string | null;
  materials?: string | null;
  approx_price?: number | string | null;
  currency?: string | null;
  official_store_url?: string | null;
  source_credit_text?: string | null;
  is_clone?: boolean | null;
  clone_of_text?: string | null;
  status?: string | null;
  image_urls?: string[];
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function parsePriceFromName(name: string): { price: number | null; currency: string } {
  // e.g. "... - 1028k", "... - 1096kA" , "... - 1.200k", "... - 2.000.000"
  const m = name.match(/[-–]\s*([0-9][0-9.,]*)\s*(k|K|tr|m|usd|\$)?/);
  if (!m) return { price: null, currency: "VND" };
  const raw = m[1].replace(/\./g, "").replace(/,/g, "");
  const n = Number(raw);
  if (!Number.isFinite(n)) return { price: null, currency: "VND" };
  const suffix = (m[2] ?? "k").toLowerCase();
  if (suffix === "k") return { price: n * 1000, currency: "VND" };
  if (suffix === "tr" || suffix === "m") return { price: n * 1_000_000, currency: "VND" };
  if (suffix === "usd" || suffix === "$") return { price: n, currency: "USD" };
  return { price: n * 1000, currency: "VND" };
}

export async function POST(request: Request) {
  const guard = await requireAdminOrMod();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as {
    items?: GoogleFormBalisongItem[];
    brandName?: string;
    replaceImages?: boolean;
  } | null;
  const items = Array.isArray(body?.items) ? body.items : [];
  const defaultBrandName = (body?.brandName ?? "Google Form Import").trim() || "Google Form Import";
  const replaceImages = body?.replaceImages === true;

  if (items.length === 0) {
    return NextResponse.json({ error: "emptyItems" }, { status: 400 });
  }

  // ensure default brand exists
  const defaultBrandSlug = slugify(defaultBrandName) || "google-form-import";
  const { data: existingBrand } = await admin
    .from("brands")
    .select("id")
    .eq("slug", defaultBrandSlug)
    .maybeSingle();
  let defaultBrandId = existingBrand?.id as string | undefined;
  if (!defaultBrandId) {
    const { data: createdBrand } = await admin
      .from("brands")
      .insert({ name: defaultBrandName, slug: defaultBrandSlug })
      .select("id")
      .single();
    defaultBrandId = createdBrand?.id as string | undefined;
  }
  if (!defaultBrandId) {
    return NextResponse.json({ error: "brandMissing" }, { status: 500 });
  }

  let imported = 0;
  let imagesStored = 0;
  let imagesFallback = 0;

  for (const item of items) {
    const name = String(item?.name ?? "").trim();
    if (!name) continue;
    const slug = (String(item?.slug ?? "").trim() || slugify(name)).slice(0, 120);
    if (!slug) continue;

    const handleType = item?.handle_type === "sandwich" ? "sandwich" : "channel";
    const pivotRaw = String(item?.pivot_type ?? "");
    const pivotType = ["bushing", "washer", "bearing", "other"].includes(pivotRaw)
      ? pivotRaw
      : null;

    const parsed = parsePriceFromName(name);
    const approxPrice =
      item?.approx_price !== null && item?.approx_price !== undefined && String(item.approx_price).trim() !== ""
        ? Number(item.approx_price)
        : parsed.price;
    const currency = (item?.currency ?? "").trim() || (approxPrice ? parsed.currency : "USD");

    // resolve brand (by brand_name if provided, else default)
    let brandId = defaultBrandId;
    const brandName = (item?.brand_name ?? "").trim();
    if (brandName) {
      const bSlug = slugify(brandName) || defaultBrandSlug;
      const { data: b } = await admin.from("brands").select("id").eq("slug", bSlug).maybeSingle();
      if (b?.id) brandId = b.id as string;
      else {
        const { data: cb } = await admin
          .from("brands")
          .insert({ name: brandName, slug: bSlug })
          .select("id")
          .single();
        if (cb?.id) brandId = cb.id as string;
      }
    }

    const { data: balisong, error: balisongError } = await admin
      .from("balisongs")
      .upsert(
        {
          slug,
          name,
          brand_id: brandId,
          handle_type: handleType,
          pivot_type: pivotType,
          materials: item?.materials ? String(item.materials) : null,
          approx_price: approxPrice,
          currency,
          official_store_url: item?.official_store_url || null,
          source_credit_text: item?.source_credit_text || null,
          is_clone: item?.is_clone === true,
          clone_of_text: item?.clone_of_text || null,
          status: item?.status === "hidden" ? "hidden" : "published",
          deleted_at: null, // revive if previously soft-deleted
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();

    if (balisongError || !balisong?.id) continue;

    const balisongId = balisong.id as string;
    const imageUrls = (Array.isArray(item?.image_urls) ? item.image_urls : [])
      .map((u) => String(u))
      .filter(Boolean)
      .slice(0, MAX_IMAGES_PER_BALISONG);

    if (imageUrls.length > 0) {
      // Backfill policy:
      // - if no images: import
      // - if images exist but are only remote Google links (old broken import): replace with stored optimized copies
      // - if images already stored in Supabase (storage_path set): skip
      const { data: existingImgs } = await admin
        .from("balisong_images")
        .select("id, url, storage_path")
        .eq("balisong_id", balisongId);

      const hasStoredImage = (existingImgs ?? []).some((img) => Boolean(img.storage_path));
      const hasOnlyGoogleRemote =
        (existingImgs ?? []).length > 0 &&
        !hasStoredImage &&
        (existingImgs ?? []).every((img) => isGoogleHostedImageUrl(String(img.url ?? "")));

      if (replaceImages || hasOnlyGoogleRemote) {
        // Full re-import: remove old rows so the new source image becomes primary.
        await admin.from("balisong_images").delete().eq("balisong_id", balisongId);
      }

      const shouldImportImages =
        replaceImages ||
        !existingImgs ||
        existingImgs.length === 0 ||
        hasOnlyGoogleRemote;

      if (shouldImportImages) {
        for (let i = 0; i < imageUrls.length; i++) {
          const sourceUrl = imageUrls[i];
          let finalUrl = sourceUrl;
          let storagePath: string | null = null;

          // Download & optimize Google-hosted images into Supabase Storage so
          // they don't break and we control size (important for free tier).
          if (isGoogleHostedImageUrl(sourceUrl)) {
            const optimized = await downloadAndOptimizeImage(sourceUrl);
            if (optimized) {
              const filePath = `${balisongId}/${Date.now()}-${i}.webp`;
              const { error: uploadError } = await admin.storage
                .from("balisongs")
                .upload(filePath, optimized, {
                  contentType: "image/webp",
                  upsert: false,
                });
              if (!uploadError) {
                const { data: pub } = admin.storage
                  .from("balisongs")
                  .getPublicUrl(filePath);
                finalUrl = pub.publicUrl;
                storagePath = filePath;
                imagesStored++;
              } else {
                imagesFallback++;
              }
            } else {
              imagesFallback++;
            }
            // If download/optimize fails, fall back to the original URL so the
            // import still succeeds (better than no image row).
          }

          await admin.from("balisong_images").insert({
            balisong_id: balisongId,
            url: finalUrl,
            storage_path: storagePath,
            is_primary: i === 0,
            sort_order: i,
          });
        }
      }
    }

    imported++;

    await recordAuditLog({
      actorId: guard.profile.id,
      action: "balisongs.google_import",
      targetTable: "balisongs",
      targetId: balisongId,
      afterData: { name, slug, approx_price: approxPrice, currency },
    });
  }

  await invalidateHomepage();
  return NextResponse.json({
    ok: true,
    imported,
    imagesStored,
    imagesFallback,
  });
}
