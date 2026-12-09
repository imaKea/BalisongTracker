import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdminOrMod } from "@/lib/auth/admin-guard";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

async function invalidateHomepage() {
  revalidatePath("/en/balisongs");
  revalidatePath("/vi/balisongs");
  revalidateTag("homepage", { expire: 0 });
}

function escapeCsv(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET() {
  const guard = await requireAdminOrMod();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const { data } = await admin
    .from("balisongs")
    .select(
      "slug, name, handle_type, pivot_type, materials, approx_price, currency, official_store_url, source_credit_text, is_clone, clone_of_text, status, brand:brands(slug)"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const header =
    "slug,brand_slug,name,handle_type,pivot_type,materials,approx_price,currency,official_store_url,source_credit_text,is_clone,clone_of_text,status";

  const rows = (data ?? []).map((r) => {
    const b = Array.isArray(r.brand) ? r.brand[0] : r.brand;
    return [
      escapeCsv(r.slug),
      escapeCsv(b?.slug ?? ""),
      escapeCsv(r.name),
      escapeCsv(r.handle_type),
      escapeCsv(r.pivot_type),
      escapeCsv(r.materials),
      escapeCsv(r.approx_price),
      escapeCsv(r.currency),
      escapeCsv(r.official_store_url),
      escapeCsv(r.source_credit_text),
      escapeCsv(r.is_clone),
      escapeCsv(r.clone_of_text),
      escapeCsv(r.status),
    ].join(",");
  });

  const csv = [header, ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="balisongs-export.csv"',
    },
  });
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

  const { csv } = (await request.json()) as { csv?: string };
  if (!csv || typeof csv !== "string") {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return NextResponse.json({ error: "emptyCsv" }, { status: 400 });
  }

  const { data: brands } = await admin.from("brands").select("id, slug");
  const brandMap = new Map((brands ?? []).map((b) => [b.slug, b.id]));

  let imported = 0;
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.replace(/^"|"$/g, "").trim());
    const [
      slug,
      brandSlug,
      name,
      handleType,
      pivotType,
      materials,
      approxPrice,
      currency,
      officialStoreUrl,
      sourceCreditText,
      isClone,
      cloneOfText,
      status,
    ] = cols;

    const brandId = brandMap.get(brandSlug);
    if (!slug || !name || !brandId) continue;

    const { error } = await admin.from("balisongs").upsert(
      {
        slug,
        brand_id: brandId,
        name,
        handle_type: handleType === "sandwich" ? "sandwich" : "channel",
        pivot_type: ["bushing", "washer", "bearing", "other"].includes(
          pivotType ?? ""
        )
          ? pivotType
          : null,
        materials: materials || null,
        approx_price: approxPrice ? Number(approxPrice) : null,
        currency: currency || "USD",
        official_store_url: officialStoreUrl || null,
        source_credit_text: sourceCreditText || null,
        is_clone: isClone === "true",
        clone_of_text: cloneOfText || null,
        status: status === "hidden" ? "hidden" : "published",
      },
      { onConflict: "slug" }
    );
    if (!error) imported++;
  }

  await recordAuditLog({
    actorId: guard.profile.id,
    action: "balisongs.csv_import",
    targetTable: "balisongs",
    afterData: { imported },
  });

  await invalidateHomepage();
  return NextResponse.json({ ok: true, imported });
}
