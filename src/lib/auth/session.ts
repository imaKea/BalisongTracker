import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export function needsOnboarding(
  profile: Pick<
    Profile,
    "display_name" | "is_18_plus" | "accepted_terms_at"
  > | null
): boolean {
  if (!profile) return true;
  return (
    !profile.display_name ||
    !profile.is_18_plus ||
    !profile.accepted_terms_at
  );
}

export function canAccessAdmin(
  profile: Pick<Profile, "role" | "is_banned" | "deleted_at"> | null
): boolean {
  if (!profile || profile.deleted_at || profile.is_banned) return false;
  return profile.role === "admin" || profile.role === "moderator";
}

export const getCurrentUserAndProfile = cache(async (): Promise<{
  userId: string | null;
  profile: Profile | null;
}> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { userId: null, profile: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    profile: (profile as Profile | null) ?? null,
  };
});
