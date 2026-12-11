import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { updateAccountProfileSchema } from "@/lib/validations/phase2";
import { sanitizeText } from "@/lib/utils";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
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

    const rl = await checkRateLimit(`profile_update:${user.id}`, 20, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = updateAccountProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "invalidInput" },
        { status: 400 }
      );
    }

    const {
      displayName,
      countryCode,
      preferredLanguage,
      bio,
      showCollection,
      showTrickProgress,
      username,
      showBio,
      showCountry,
      showActivity,
      showFollowers,
      showFollowing,
      socialLinks,
      coverUrl,
      showSocialLinks,
    } = parsed.data;

    // Check if display name is taken (excluding current user)
    const { data: existingDisplayName } = await supabase
      .from("profiles")
      .select("id")
      .ilike("display_name", displayName)
      .neq("id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (existingDisplayName) {
      return NextResponse.json({ error: "nameTaken" }, { status: 409 });
    }

    // Check if username is taken (excluding current user)
    if (username) {
      const { data: existingUsername } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", username)
        .neq("id", user.id)
        .is("deleted_at", null)
        .maybeSingle();

      if (existingUsername) {
        return NextResponse.json({ error: "usernameTaken" }, { status: 409 });
      }
    }

    const updatePayload: Record<string, unknown> = {
      display_name: displayName,
      country_code: countryCode,
      preferred_language: preferredLanguage,
      bio: sanitizeText(bio || "") || null,
      show_collection: showCollection,
      show_trick_progress: showTrickProgress,
      username: username || null,
      social_links: socialLinks ?? [],
      cover_url: coverUrl || null,
    };
    if (typeof showBio === "boolean") updatePayload.show_bio = showBio;
    if (typeof showCountry === "boolean") updatePayload.show_country = showCountry;
    if (typeof showActivity === "boolean") updatePayload.show_activity = showActivity;
    if (typeof showFollowers === "boolean") updatePayload.show_followers = showFollowers;
    if (typeof showFollowing === "boolean") updatePayload.show_following = showFollowing;
    const { saveSearchHistory } = body;
    if (typeof saveSearchHistory === "boolean") updatePayload.save_search_history = saveSearchHistory;
    if (typeof showSocialLinks === "boolean") updatePayload.show_social_links = showSocialLinks;

    const { error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id);

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "nameTaken" }, { status: 409 });
      }
      return NextResponse.json({ error: "failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
