import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { createListingSchema } from "@/lib/validations/phase4";
import { checkRateLimit } from "@/lib/rate-limit";
import { createListing } from "@/lib/services/marketplace";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const admin = createAdminSupabaseClient();
    if (!supabase || !admin) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`listing_create:${user.id}`, 10, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, country_code, created_at, is_banned, is_suspended, deleted_at")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.deleted_at || profile.is_banned || profile.is_suspended) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const formData = await request.formData();
    const rawPayload = {
      title: String(formData.get("title") || ""),
      type: String(formData.get("type") || "sell"),
      balisongId: String(formData.get("balisongId") || ""),
      customItemName: String(formData.get("customItemName") || ""),
      condition: String(formData.get("condition") || "used"),
      isClone: formData.get("isClone") === "true",
      price: formData.get("price") ? Number(formData.get("price")) : null,
      currency: String(formData.get("currency") || "USD"),
      description: String(formData.get("description") || ""),
      shippingOption: String(formData.get("shippingOption") || "domestic"),
      contactMethod: String(formData.get("contactMethod") || "discord"),
      contactValue: String(formData.get("contactValue") || ""),
      confirmRules: formData.get("confirmRules") === "true",
    };

    const parsed = createListingSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }

    const result = await createListing(admin, user, profile, parsed.data, formData);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, ...result.extra },
        { status: result.status },
      );
    }

    return NextResponse.json({
      ok: true,
      id: result.id,
      status: result.status,
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
