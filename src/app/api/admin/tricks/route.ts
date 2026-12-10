import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminOnly, requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { adminTrickSchema } from "@/lib/validations/phase2";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeText } from "@/lib/utils";
import { parseVideoUrl, youtubeUrlFromParsed } from "@/lib/video";

const bulkSchema = z.object({
  action: z.enum([
    "bulk_publish",
    "bulk_hide",
    "bulk_delete",
    "bulk_approve",
    "bulk_reject",
  ]),
  ids: z.array(z.string().uuid()).min(1),
  reason: z.string().trim().max(500).optional().default(""),
});

const reviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  id: z.string().uuid(),
  reason: z.string().trim().max(500).optional().default(""),
});

const categoryUpdateSchema = z.object({
  action: z.literal("update_category"),
  key: z.enum(["basic", "intermediate", "advanced", "tech"]),
  descriptionEn: z.string().trim().max(1000),
  descriptionVi: z.string().trim().max(1000),
});

async function invalidateTrickCatalog() {
  revalidatePath("/tricks");
  revalidatePath("/en/tricks");
  revalidatePath("/vi/tricks");
  revalidateTag("trick-catalog", { expire: 0 });
  revalidateTag("homepage", { expire: 0 });
}

export async function POST(request: Request) {
  const body = await request.json();

  if (body?.action === "update_category") {
    const guard = await requireAdminOnly();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const parsed = categoryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }
    const { error } = await admin
      .from("trick_categories")
      .update({
        description_en: sanitizeText(parsed.data.descriptionEn),
        description_vi: sanitizeText(parsed.data.descriptionVi),
      })
      .eq("key", parsed.data.key);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: "trick_category.update",
      targetTable: "trick_categories",
      targetId: parsed.data.key,
    });
    await invalidateTrickCatalog();
    return NextResponse.json({ ok: true });
  }

  const guard = await requireAdminOrMod();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  if (
    body?.action === "bulk_publish" ||
    body?.action === "bulk_hide" ||
    body?.action === "bulk_delete" ||
    body?.action === "bulk_approve" ||
    body?.action === "bulk_reject"
  ) {
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const { action, ids, reason } = parsed.data;
    const updatePayload =
      action === "bulk_publish" || action === "bulk_approve"
        ? { status: "published", rejection_reason: null }
        : action === "bulk_hide"
          ? { status: "hidden" }
          : action === "bulk_reject"
            ? { status: "rejected", rejection_reason: sanitizeText(reason) || null }
            : { deleted_at: new Date().toISOString() };

    const { error } = await admin
      .from("tricks")
      .update(updatePayload)
      .in("id", ids);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    await recordAuditLog({
      actorId: guard.profile.id,
      action: `tricks.${action}`,
      targetTable: "tricks",
      afterData: { count: ids.length },
    });
    await invalidateTrickCatalog();
    return NextResponse.json({ ok: true });
  }

  if (body?.action === "approve" || body?.action === "reject") {
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const { action, id, reason } = parsed.data;
    const { error } = await admin
      .from("tricks")
      .update({
        status: action === "approve" ? "published" : "rejected",
        rejection_reason:
          action === "reject" ? sanitizeText(reason) || null : null,
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: `tricks.${action}`,
      targetTable: "tricks",
      targetId: id,
      reason: reason || null,
    });
    await invalidateTrickCatalog();
    return NextResponse.json({ ok: true });
  }

  // Create or Update Trick
  const parsed = adminTrickSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const d = parsed.data;
  const rawVideo = d.videoUrl || d.youtubeUrl || "";
  const parsedVideo = parseVideoUrl(rawVideo);
  const payload = {
    slug: d.slug,
    name_en: sanitizeText(d.nameEn),
    name_vi: sanitizeText(d.nameVi),
    category: d.category,
    description_en: sanitizeText(d.descriptionEn || ""),
    description_vi: sanitizeText(d.descriptionVi || ""),
    youtube_url: youtubeUrlFromParsed(parsedVideo),
    video_url: parsedVideo?.url ?? null,
    video_platform: parsedVideo?.platform ?? null,
    video_embed_url: parsedVideo?.embedUrl ?? null,
    video_credit_name: d.videoCreditName
      ? sanitizeText(d.videoCreditName)
      : null,
    video_credit_url: d.videoCreditUrl || null,
    sort_order: d.sortOrder,
    status: d.status,
  };

  let trickId: string | undefined = typeof body?.id === "string" ? body.id : undefined;

  if (trickId) {
    const { error } = await admin.from("tricks").update(payload).eq("id", trickId);
    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: "tricks.update",
      targetTable: "tricks",
      targetId: trickId,
    });
  } else {
    const { data: created, error } = await admin
      .from("tricks")
      .insert({ ...payload, created_by: guard.profile.id })
      .select("id")
      .single();

    if (error || !created) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    trickId = created.id;
    await recordAuditLog({
      actorId: guard.profile.id,
      action: "tricks.create",
      targetTable: "tricks",
      targetId: trickId,
    });
  }

  // Sync prerequisites and related only when explicitly provided.
  // (Admin edit form currently omits these fields; defaulting missing to []
  // would wipe existing relations on every edit.)
  if (trickId) {
    const hasPrereqs = Object.prototype.hasOwnProperty.call(body, "prerequisiteIds");
    const hasRelated = Object.prototype.hasOwnProperty.call(body, "relatedIds");

    if (hasPrereqs) {
      await admin.from("trick_prerequisites").delete().eq("trick_id", trickId);
      if (d.prerequisiteIds.length > 0) {
        await admin.from("trick_prerequisites").insert(
          d.prerequisiteIds
            .filter((pid) => pid !== trickId)
            .map((pid) => ({ trick_id: trickId!, prerequisite_id: pid }))
        );
      }
    }

    if (hasRelated) {
      await admin.from("trick_related").delete().eq("trick_id", trickId);
      if (d.relatedIds.length > 0) {
        await admin.from("trick_related").insert(
          d.relatedIds
            .filter((rid) => rid !== trickId)
            .map((rid) => ({ trick_id: trickId!, related_id: rid }))
        );
      }
    }
  }

  await invalidateTrickCatalog();
  return NextResponse.json({ ok: true, id: trickId });
}
