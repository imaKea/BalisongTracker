import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminOnly, requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

const trashTableSchema = z.enum(["tricks", "balisongs", "brands"]);

const singleSchema = z.object({
  table: trashTableSchema,
  id: z.string().uuid(),
  action: z.enum(["restore", "hard_delete"]),
});

const bulkSchema = z.object({
  action: z.literal("hard_delete_bulk"),
  items: z
    .array(z.object({ table: trashTableSchema, id: z.string().uuid() }))
    .min(1),
});

const allSchema = z.object({
  action: z.literal("hard_delete_all"),
});

const TRASH_TABLES = ["tricks", "balisongs", "brands"] as const;

async function invalidateCatalog() {
  revalidatePath("/tricks");
  revalidatePath("/en/tricks");
  revalidatePath("/vi/tricks");
  revalidateTag("trick-catalog", { expire: 0 });
  revalidateTag("homepage", { expire: 0 });
}

export async function POST(request: Request) {
  const body = await request.json();

  const bulk = bulkSchema.safeParse(body);
  if (bulk.success) {
    const guard = await requireAdminOnly();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const byTable = new Map<
      (typeof TRASH_TABLES)[number],
      string[]
    >();
    for (const item of bulk.data.items) {
      const ids = byTable.get(item.table) ?? [];
      ids.push(item.id);
      byTable.set(item.table, ids);
    }

    let deleted = 0;
    let failed = 0;
    for (const [table, ids] of byTable) {
      const { data, error } = await admin
        .from(table)
        .delete()
        .in("id", ids)
        .select("id");
      if (error) {
        failed += ids.length;
        continue;
      }
      const count = data?.length ?? 0;
      deleted += count;
      failed += ids.length - count;
      await recordAuditLog({
        actorId: guard.profile.id,
        action: `${table}.hard_delete_bulk`,
        targetTable: table,
        afterData: { ids, deleted: count },
      });
    }

    await invalidateCatalog();
    return NextResponse.json({ ok: true, deleted, failed });
  }

  const all = allSchema.safeParse(body);
  if (all.success) {
    const guard = await requireAdminOnly();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    let deleted = 0;
    // Delete child-ish tables first so brand FK restrictions cause fewer failures.
    for (const table of TRASH_TABLES) {
      const { data, error } = await admin
        .from(table)
        .delete()
        .not("deleted_at", "is", null)
        .select("id");
      const count = error ? 0 : data?.length ?? 0;
      deleted += count;
      await recordAuditLog({
        actorId: guard.profile.id,
        action: `${table}.hard_delete_all`,
        targetTable: table,
        afterData: { deleted: count, error: error?.message ?? null },
      });
    }

    await invalidateCatalog();
    return NextResponse.json({ ok: true, deleted });
  }

  const parsed = singleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const guard =
    parsed.data.action === "hard_delete"
      ? await requireAdminOnly()
      : await requireAdminOrMod();

  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const { table, id, action } = parsed.data;

  if (action === "restore") {
    const { error } = await admin
      .from(table)
      .update({ deleted_at: null })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    await recordAuditLog({
      actorId: guard.profile.id,
      action: `${table}.restore`,
      targetTable: table,
      targetId: id,
    });
    await invalidateCatalog();
    return NextResponse.json({ ok: true });
  }

  const { error } = await admin.from(table).delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  await recordAuditLog({
    actorId: guard.profile.id,
    action: `${table}.hard_delete`,
    targetTable: table,
    targetId: id,
  });

  await invalidateCatalog();

  return NextResponse.json({ ok: true });
}
