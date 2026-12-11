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
