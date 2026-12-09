import { NextResponse } from "next/server";
import { onboardingSchema } from "@/lib/validations/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "generic";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const { displayName, countryCode, preferredLanguage } = parsed.data;

    // Check uniqueness (case-insensitive)
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .ilike("display_name", displayName)
      .neq("id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: "nameTaken" }, { status: 409 });
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        display_name: displayName,
        country_code: countryCode,
        preferred_language: preferredLanguage,
        is_18_plus: true,
        accepted_terms_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      console.error("[ONBOARDING] Update error:", updateError.message);
      if (updateError.code === "23505") {
        return NextResponse.json({ error: "nameTaken" }, { status: 409 });
      }
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, preferredLanguage });
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
}
