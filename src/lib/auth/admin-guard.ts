import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function requireAdminOrMod(): Promise<
  | { ok: true; profile: Profile }
  | { ok: false; status: number; error: string }
> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, status: 500, error: "serverError" };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, status: 401, error: "unauthorized" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    profile.deleted_at ||
    profile.is_banned ||
    (profile.role !== "admin" && profile.role !== "moderator")
  ) {
    return { ok: false, status: 403, error: "forbidden" };
  }

  return { ok: true, profile: profile as Profile };
}

export async function requireAdminOnly(): Promise<
  | { ok: true; profile: Profile }
  | { ok: false; status: number; error: string }
> {
  const res = await requireAdminOrMod();
  if (!res.ok) return res;
  if (res.profile.role !== "admin") {
    return { ok: false, status: 403, error: "adminOnly" };
  }
  return res;
}
