import type { SupabaseClient } from "@supabase/supabase-js";

export async function isBlockedEitherWay(
  supabase: SupabaseClient,
  a: string,
  b: string
): Promise<boolean> {
  if (!a || !b || a === b) return false;
  const { data } = await supabase
    .from("blocks")
    .select("blocker_id")
    .or(`and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a})`)
    .limit(1);
  return (data?.length ?? 0) > 0;
}

/**
 * Every user id that `userId` has blocked or been blocked by.
 * Single implementation shared by the community feed, comments and search.
 */
export async function blockedIds(
  supabase: SupabaseClient,
  userId: string
): Promise<string[]> {
  const { data } = await supabase
    .from("blocks")
    .select("blocker_id, blocked_id")
    .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
  const ids = new Set<string>();
  for (const row of data ?? []) {
    ids.add(row.blocker_id === userId ? row.blocked_id : row.blocker_id);
  }
  return [...ids];
}
