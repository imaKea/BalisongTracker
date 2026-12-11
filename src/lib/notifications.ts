import { createAdminSupabaseClient } from "@/lib/supabase/server";

const PREFERENCE_TYPES = new Set([
  "new_follower",
  "post_reaction",
  "new_comment",
  "comment_reply",
  "mention",
  "helpful_contribution",
  "badge_earned",
  "community_announcement",
  "account_security",
  "moderation_update",
]);

export async function notifyUser(input: {
  userId: string;
  actorId?: string;
  type: string;
  titleEn: string;
  titleVi: string;
  bodyEn?: string;
  bodyVi?: string;
  linkUrl?: string;
}) {
  if (!input.userId) return;
  if (input.actorId && input.actorId === input.userId) return;

  const admin = createAdminSupabaseClient();
  if (!admin) return;

  if (PREFERENCE_TYPES.has(input.type)) {
    const { data: prefs } = await admin
      .from("notification_preferences")
      .select(input.type)
      .eq("user_id", input.userId)
      .maybeSingle();
    if (prefs && (prefs as unknown as Record<string, boolean>)[input.type] === false) return;
  }

  await admin.from("notifications").insert({
    user_id: input.userId,
    actor_id: input.actorId ?? null,
    type: input.type,
    title_en: input.titleEn,
    title_vi: input.titleVi,
    body_en: input.bodyEn ?? null,
    body_vi: input.bodyVi ?? null,
    link_url: input.linkUrl ?? null,
  });
}
