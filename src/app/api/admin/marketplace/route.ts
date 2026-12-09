import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  entity: z.enum(["listing", "review"]),
  id: z.string().uuid(),
  action: z.enum(["approve", "hide", "delete", "update"]),
  title: z.string().trim().min(2).max(140).optional(),
  price: z.number().nonnegative().nullable().optional(),
  currency: z.string().trim().max(10).optional(),
  status: z.enum(["active", "pending", "sold", "expired", "hidden"]).optional(),
  isClone: z.boolean().optional(),
});

async function invalidateHomepage() {
  revalidatePath("/en/marketplace");
  revalidatePath("/vi/marketplace");
  revalidateTag("homepage", { expire: 0 });
}

export async function POST(request: Request) {
  const guard = await requireAdminOrMod();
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

  const { entity, id, action } = parsed.data;

  if (entity === "review") {
    await admin
      .from("reviews")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);
    await recordAuditLog({
      actorId: guard.profile.id,
      action: "reviews.delete",
      targetTable: "reviews",
      targetId: id,
    });
    return NextResponse.json({ ok: true });
  }

  const payload =
    action === "update"
      ? {
          ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
          ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
          ...(parsed.data.currency !== undefined ? { currency: parsed.data.currency } : {}),
          ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
          ...(parsed.data.isClone !== undefined ? { is_clone: parsed.data.isClone } : {}),
        }
      : action === "approve"
        ? { status: "active", flagged_reason: null }
        : action === "hide"
          ? { status: "hidden" }
          : { status: "hidden", deleted_at: new Date().toISOString() };

  await admin.from("listings").update(payload).eq("id", id);
  await recordAuditLog({
    actorId: guard.profile.id,
    action: `listings.${action}`,
    targetTable: "listings",
    targetId: id,
  });

  await invalidateHomepage();

  return NextResponse.json({ ok: true });
}
