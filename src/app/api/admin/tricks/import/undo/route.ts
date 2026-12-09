import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminOnly } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  batchId: z.string().uuid(),
});

export async function POST(request: Request) {
  const guard = await requireAdminOnly();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const { batchId } = parsed.data;
  const { data: batch } = await admin
    .from("import_batches")
    .select("*")
    .eq("id", batchId)
    .maybeSingle();

  if (!batch || batch.reverted_at) {
    return NextResponse.json(
      { error: "Batch not found or already reverted" },
      { status: 404 }
    );
  }

  // 1. Restore updated tricks from snapshots
  const snapshots = Array.isArray(batch.snapshots) ? batch.snapshots : [];
  const updatedIds = new Set<string>();
  for (const snap of snapshots) {
    if (!snap || typeof snap !== "object" || !("id" in snap)) continue;
    const s = snap as Record<string, unknown>;
    const id = String(s.id);
    updatedIds.add(id);
    await admin
      .from("tricks")
      .update({
        name_en: s.name_en,
        name_vi: s.name_vi,
        category: s.category,
        description_en: s.description_en,
        description_vi: s.description_vi,
        youtube_url: s.youtube_url,
        video_credit_name: s.video_credit_name,
        status: s.status,
        import_batch_id: s.import_batch_id ?? null,
      })
      .eq("id", id);
  }

  // 2. Soft-delete tricks created by this batch
  const { data: batchTricks } = await admin
    .from("tricks")
    .select("id")
    .eq("import_batch_id", batchId);

  const createdIds = (batchTricks ?? [])
    .map((t) => t.id)
    .filter((id) => !updatedIds.has(id));

  if (createdIds.length > 0) {
    await admin
      .from("tricks")
      .update({ deleted_at: new Date().toISOString() })
      .in("id", createdIds);
  }

  await admin
    .from("import_batches")
    .update({ reverted_at: new Date().toISOString() })
    .eq("id", batchId);

  await recordAuditLog({
    actorId: guard.profile.id,
    action: "tricks.import_undo",
    targetTable: "import_batches",
    targetId: batchId,
  });

  revalidatePath("/en/tricks");
  revalidatePath("/vi/tricks");
  revalidateTag("trick-catalog", { expire: 0 });
  revalidateTag("homepage", { expire: 0 });

  return NextResponse.json({ ok: true });
}
