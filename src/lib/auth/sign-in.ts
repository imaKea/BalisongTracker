import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

type AuthProfile = Pick<
  Profile,
  "display_name" | "is_18_plus" | "accepted_terms_at"
>;

export type PasswordSignIn =
  | { ok: true; userId: string; profile: AuthProfile | null }
  | { ok: false; reason: "invalid" | "generic" };

/**
 * Sign in with email + password using the cookie-aware server client, so the
 * auth cookies land on the response. A correct password is all that is needed.
 */
export async function signInWithPassword(
  email: string,
  password: string
): Promise<PasswordSignIn> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, reason: "generic" };

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.toLowerCase().trim(),
    password,
  });

  if (error || !data.user) {
    // Supabase returns 400 for bad credentials; anything else is a
    // configuration/network problem we should not expose as "wrong password".
    const status = error?.status;
    if (status === 400 || status === 401) {
      return { ok: false, reason: "invalid" };
    }
    console.error("[AUTH] signInWithPassword error:", error?.message);
    return { ok: false, reason: "generic" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, is_18_plus, accepted_terms_at")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    ok: true,
    userId: data.user.id,
    profile: (profile as AuthProfile | null) ?? null,
  };
}
