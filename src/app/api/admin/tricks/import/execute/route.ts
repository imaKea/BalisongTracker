import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";
import { normalizeForMatch } from "@/lib/import/normalize";
import type { ImportOptions, PreviewRow } from "@/lib/import/validator";

const CHUNK_SIZE = 200;

export async function POST(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const body = (await request.json()) as {
    sourceType: "google_sheet" | "file" | "paste" | "cli";
    sheetId?: string | null;
    tabNames: string[];
    options: ImportOptions;
    rows: PreviewRow[];
  };

  const includedRows = (body.rows ?? []).filter(
    (r) => r.included && (r.status === "new" || r.status === "update") && r.category
  );

  if (includedRows.length === 0) {
    return NextResponse.json({ error: "No valid rows selected" }, { status: 400 });
  }

  // Create batch record first
  const { data: batch, error: batchErr } = await admin
    .from("import_batches")
    .insert({
      source_type: body.sourceType || "google_sheet",
      sheet_id: body.sheetId ?? null,
      tab_names: body.tabNames ?? [],
      options: body.options ?? {},
      created_by: guard.profile.id,
    })
    .select("id")
    .single();

  if (batchErr || !batch) {
    console.error("[IMPORT EXECUTE] Batch error:", batchErr?.message);
    return NextResponse.json(
      { error: `Failed to create import batch: ${batchErr?.message || "unknown"}` },
      { status: 500 }
    );
  }

  const batchId = batch.id;
  const snapshots: Record<string, unknown>[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  try {
    // Process in chunks of 200
    for (let i = 0; i < includedRows.length; i += CHUNK_SIZE) {
      const chunk = includedRows.slice(i, i + CHUNK_SIZE);
      const toInsert = chunk.filter((r) => r.status === "new");
      const toUpdate = chunk.filter((r) => r.status === "update" && r.existingId);

      if (toInsert.length > 0) {
        const { data: allSlugRows } = await admin.from("tricks").select("slug");
        const usedSlugs = new Set((allSlugRows ?? []).map((s) => s.slug));

        const insertPayload = toInsert.map((r) => {
          let uniqueSlug = r.slug;
          if (usedSlugs.has(uniqueSlug)) {
            let n = 2;
            while (usedSlugs.has(`${r.slug}-${n}`)) n++;
            uniqueSlug = `${r.slug}-${n}`;
          }
          usedSlugs.add(uniqueSlug);

          return {
            slug: uniqueSlug,
            name_en: r.nameEn,
            name_vi: r.nameVi || r.nameEn,
            category: r.category!,
            description_en: r.descriptionEn,
            description_vi: r.descriptionVi,
            youtube_url: r.youtubeUrl,
            video_url: r.videoUrl,
            video_platform: r.videoPlatform,
            video_embed_url: r.videoEmbedUrl,
            video_credit_name: r.videoCreditName,
            image_url: r.imageUrl,
            sort_order: r.sortOrder,
            status: body.options.resultStatus,
            external_id: r.externalId,
            import_batch_id: batchId,
            created_by: guard.profile.id,
          };
        });

        const { error: insErr } = await admin.from("tricks").insert(insertPayload);
        if (insErr) throw new Error(insErr.message);
        createdCount += toInsert.length;
      }

      if (toUpdate.length > 0) {
        const existingIds = toUpdate.map((r) => r.existingId!);
        const { data: prevRows } = await admin
          .from("tricks")
          .select("*")
          .in("id", existingIds);

        for (const prev of prevRows ?? []) {
          snapshots.push(prev);
        }

        for (const r of toUpdate) {
          const updatePayload: Record<string, unknown> = {
            import_batch_id: batchId,
          };
          const overwriteAll = body.options.mode === "update_overwrite";

          if (overwriteAll || r.nameEn) updatePayload.name_en = r.nameEn;
          if (overwriteAll || r.nameVi) updatePayload.name_vi = r.nameVi;
          if (overwriteAll || r.category) updatePayload.category = r.category;
          if (overwriteAll || r.descriptionEn)
            updatePayload.description_en = r.descriptionEn;
          if (overwriteAll || r.descriptionVi)
            updatePayload.description_vi = r.descriptionVi;
          if (overwriteAll || r.youtubeUrl)
            updatePayload.youtube_url = r.youtubeUrl;
          if (overwriteAll || r.videoUrl)
            updatePayload.video_url = r.videoUrl;
          if (overwriteAll || r.videoPlatform)
            updatePayload.video_platform = r.videoPlatform;
          if (overwriteAll || r.videoEmbedUrl)
            updatePayload.video_embed_url = r.videoEmbedUrl;
          if (overwriteAll || r.videoCreditName)
            updatePayload.video_credit_name = r.videoCreditName;
          if (overwriteAll || r.imageUrl)
            updatePayload.image_url = r.imageUrl;
          if (r.externalId) updatePayload.external_id = r.externalId;

          const { error: updErr } = await admin
            .from("tricks")
            .update(updatePayload)
            .eq("id", r.existingId!);

          if (updErr) throw new Error(updErr.message);
          updatedCount++;
        }
      }
    }

    // Second pass: resolve prerequisites by name
    const { data: allTricks } = await admin
      .from("tricks")
      .select("id, name_en, name_vi")
      .is("deleted_at", null);

    const nameToId = new Map<string, string>();
    for (const tr of allTricks ?? []) {
      nameToId.set(normalizeForMatch(tr.name_en), tr.id);
      if (tr.name_vi) nameToId.set(normalizeForMatch(tr.name_vi), tr.id);
    }

    for (const r of includedRows) {
      if (r.prerequisiteNames.length === 0) continue;
      const trickId = r.existingId || nameToId.get(normalizeForMatch(r.nameEn));
      if (!trickId) continue;

      const prereqIds = r.prerequisiteNames
        .map((n) => nameToId.get(normalizeForMatch(n)))
        .filter((pid): pid is string => Boolean(pid && pid !== trickId));

      if (prereqIds.length > 0) {
        await admin.from("trick_prerequisites").upsert(
          prereqIds.map((pid) => ({ trick_id: trickId, prerequisite_id: pid })),
          { onConflict: "trick_id,prerequisite_id" }
        );
      }
    }

    const skippedCount = (body.rows ?? []).length - includedRows.length;

    await admin
      .from("import_batches")
      .update({
        created_count: createdCount,
        updated_count: updatedCount,
        skipped_count: skippedCount,
        snapshots,
      })
      .eq("id", batchId);

    await recordAuditLog({
      actorId: guard.profile.id,
      action: "tricks.import_batch",
      targetTable: "import_batches",
      targetId: batchId,
      afterData: { createdCount, updatedCount, skippedCount },
    });

    revalidatePath("/en/tricks");
    revalidatePath("/vi/tricks");
    revalidateTag("trick-catalog", { expire: 0 });
    revalidateTag("homepage", { expire: 0 });

    return NextResponse.json({
      ok: true,
      batchId,
      createdCount,
      updatedCount,
      skippedCount,
    });
  } catch (err) {
    // Rollback created tricks in this batch on failure
    await admin.from("tricks").delete().eq("import_batch_id", batchId);
    await admin.from("import_batches").delete().eq("id", batchId);

    const msg = err instanceof Error ? err.message : "Import failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
