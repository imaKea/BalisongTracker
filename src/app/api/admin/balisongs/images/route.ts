import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";
import { validateImageUpload } from "@/lib/images/validate";

const MAX_IMAGES_PER_BALISONG = 5;

async function invalidateHomepage() {
  revalidatePath("/en/balisongs");
  revalidatePath("/vi/balisongs");
  revalidateTag("homepage", { expire: 0 });
}

const actionSchema = z.object({
  action: z.enum(["set_primary", "delete"]),
  imageId: z.string().uuid(),
  balisongId: z.string().uuid(),
});

export async function POST(request: Request) {
  const guard = await requireAdminOrMod();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const balisongId = formData.get("balisongId");
    const file = formData.get("file");

    if (typeof balisongId !== "string" || !(file instanceof File)) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const valid = validateImageUpload(file, buffer, 1024 * 1024);
    if (!valid.ok) {
      return NextResponse.json({ error: valid.error === "invalidFileType" ? "invalidFileType" : "fileTooLarge" }, { status: 400 });
    }

    const { count } = await admin
      .from("balisong_images")
      .select("id", { count: "exact", head: true })
      .eq("balisong_id", balisongId);

    if ((count ?? 0) >= MAX_IMAGES_PER_BALISONG) {
      return NextResponse.json({ error: "maxImagesReached" }, { status: 400 });
    }

    const storagePath = `${balisongId}/${Date.now()}.${valid.ext}`;

    const { error: uploadError } = await admin.storage
      .from("balisongs")
      .upload(storagePath, buffer, {
        contentType: valid.mime,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
    }

    const { data: pub } = admin.storage
      .from("balisongs")
      .getPublicUrl(storagePath);

    const { data: inserted, error: insertError } = await admin
      .from("balisong_images")
      .insert({
        balisong_id: balisongId,
        url: pub.publicUrl,
        storage_path: storagePath,
        is_primary: (count ?? 0) === 0,
        sort_order: count ?? 0,
      })
      .select("id, url, is_primary")
      .single();

    if (insertError || !inserted) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    await recordAuditLog({
      actorId: guard.profile.id,
      action: "balisong_images.upload",
      targetTable: "balisong_images",
      targetId: inserted.id,
    });

    await invalidateHomepage();
    return NextResponse.json({ ok: true, image: inserted });
  }

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { action, imageId, balisongId } = parsed.data;

  if (action === "set_primary") {
    await admin
      .from("balisong_images")
      .update({ is_primary: false })
      .eq("balisong_id", balisongId);

    await admin
      .from("balisong_images")
      .update({ is_primary: true })
      .eq("id", imageId);

    await invalidateHomepage();
    return NextResponse.json({ ok: true });
  }

  const { data: img } = await admin
    .from("balisong_images")
    .select("storage_path")
    .eq("id", imageId)
    .maybeSingle();

  if (img?.storage_path) {
    await admin.storage.from("balisongs").remove([img.storage_path]);
  }

  await admin.from("balisong_images").delete().eq("id", imageId);
  await invalidateHomepage();
  return NextResponse.json({ ok: true });
}
