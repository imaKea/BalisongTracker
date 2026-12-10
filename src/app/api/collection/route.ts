import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/utils";
import { checkRateLimit } from "@/lib/rate-limit";

const addSchema = z
  .object({
    balisongId: z.string().uuid().optional(),
    customName: z.string().trim().min(2).max(120).optional(),
    listType: z.enum(["using", "collection", "wishlist", "want_to_trade"]),
    notes: z.string().trim().max(300).optional(),
  })
  .refine((d) => Boolean(d.balisongId || d.customName), {
    message: "balisongId or customName required",
  });

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`collection:${user.id}`, 60, 3600);
  if (!rl.allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const body = await request.json();
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { balisongId, customName, listType, notes } = parsed.data;

  // Avoid duplicate catalog entry in same list
  if (balisongId) {
    const { data: existing } = await supabase
      .from("user_collection")
      .select("id")
      .eq("user_id", user.id)
      .eq("balisong_id", balisongId)
      .eq("list_type", listType)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ ok: true, id: existing.id });
    }
  }

  const { data, error } = await supabase
    .from("user_collection")
    .insert({
      user_id: user.id,
      balisong_id: balisongId ?? null,
      custom_name: customName ? sanitizeText(customName) : null,
      list_type: listType,
      notes: notes ? sanitizeText(notes) : null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: data.id });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`collection:${user.id}`, 60, 3600);
  if (!rl.allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const body = await request.json();

  if (typeof body?.id === "string") {
    const { error } = await supabase
      .from("user_collection")
      .delete()
      .eq("id", body.id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (typeof body?.balisongId === "string" && typeof body?.listType === "string") {
    const { error } = await supabase
      .from("user_collection")
      .delete()
      .eq("user_id", user.id)
      .eq("balisong_id", body.balisongId)
      .eq("list_type", body.listType);

    if (error) {
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "invalidInput" }, { status: 400 });
}
