import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  adminBalisongSchema,
  adminBrandSchema,
} from "@/lib/validations/phase2";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeText } from "@/lib/utils";

const softDeleteSchema = z.object({
  entity: z.enum(["brand", "balisong"]),
  action: z.literal("soft_delete"),
  id: z.string().uuid(),
});

const bulkDeleteSchema = z.object({
  entity: z.enum(["brand", "balisong"]),
  action: z.literal("bulk_delete"),
  ids: z.array(z.string().uuid()).min(1).max(200),
});

async function invalidateHomepage() {
  revalidatePath("/en/balisongs");
  revalidatePath("/vi/balisongs");
  revalidateTag("homepage", { expire: 0 });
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

  const body = await request.json();

  if (body?.action === "soft_delete") {
    const parsed = softDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const table = parsed.data.entity === "brand" ? "brands" : "balisongs";
    const { error } = await admin
      .from(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", parsed.data.id);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: `${table}.soft_delete`,
      targetTable: table,
      targetId: parsed.data.id,
    });
    await invalidateHomepage();
    return NextResponse.json({ ok: true });
  }

  if (body?.action === "bulk_delete") {
    const parsed = bulkDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const table = parsed.data.entity === "brand" ? "brands" : "balisongs";
    const { error, count } = await admin
      .from(table)
      .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
      .in("id", parsed.data.ids);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: `${table}.bulk_delete`,
      targetTable: table,
      targetId: parsed.data.ids.join(","),
      afterData: { ids: parsed.data.ids, count: count ?? parsed.data.ids.length },
    });
    await invalidateHomepage();
    return NextResponse.json({ ok: true, deleted: count ?? parsed.data.ids.length });
  }

  if (body?.entity === "brand") {
    const parsed = adminBrandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }
    const payload = {
      name: sanitizeText(parsed.data.name),
      slug: parsed.data.slug,
      website_url: parsed.data.websiteUrl || null,
    };

    if (typeof body?.id === "string") {
      const { error } = await admin
        .from("brands")
        .update(payload)
        .eq("id", body.id);
      if (error) {
        return NextResponse.json({ error: "failed" }, { status: 500 });
      }
      await recordAuditLog({
        actorId: guard.profile.id,
        action: "brands.update",
        targetTable: "brands",
        targetId: body.id,
      });
      await invalidateHomepage();
      return NextResponse.json({ ok: true });
    }

    const { data, error } = await admin
      .from("brands")
      .insert(payload)
      .select("id")
      .single();
    if (error || !data) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: "brands.create",
      targetTable: "brands",
      targetId: data.id,
    });
    await invalidateHomepage();
    return NextResponse.json({ ok: true, id: data.id });
  }

  // Balisong create/update
  const parsed = adminBalisongSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }
  const d = parsed.data;
  const payload = {
    brand_id: d.brandId,
    name: sanitizeText(d.name),
    slug: d.slug,
    handle_type: d.handleType,
    pivot_type: d.pivotType ?? null,
    materials: d.materials ? sanitizeText(d.materials) : null,
    approx_price: d.approxPrice ?? null,
    currency: d.currency,
    description_en: d.descriptionEn ? sanitizeText(d.descriptionEn) : null,
    description_vi: d.descriptionVi ? sanitizeText(d.descriptionVi) : null,
    official_store_url: d.officialStoreUrl || null,
    source_credit_text: d.sourceCreditText
      ? sanitizeText(d.sourceCreditText)
      : null,
    source_credit_url: d.sourceCreditUrl || null,
    is_clone: d.isClone,
    clone_of_text: d.cloneOfText ? sanitizeText(d.cloneOfText) : null,
    status: d.status,
  };

  if (typeof body?.id === "string") {
    const { error } = await admin
      .from("balisongs")
      .update(payload)
      .eq("id", body.id);
    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: "balisongs.update",
      targetTable: "balisongs",
      targetId: body.id,
    });
    await invalidateHomepage();
    return NextResponse.json({ ok: true });
  }

  const { data, error } = await admin
    .from("balisongs")
    .insert({ ...payload, created_by: guard.profile.id })
    .select("id")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
  await recordAuditLog({
    actorId: guard.profile.id,
    action: "balisongs.create",
    targetTable: "balisongs",
    targetId: data.id,
  });
  await invalidateHomepage();
  return NextResponse.json({ ok: true, id: data.id });
}
