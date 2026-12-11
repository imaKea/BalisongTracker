import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { PostDetailClient } from "@/components/community/PostDetailClient";

export default async function CommunityPostPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const supabase = await createServerSupabaseClient();
  if (!supabase) notFound();

  const { userId } = await getCurrentUserAndProfile();
  const { data: post } = await supabase
    .from("community_posts")
    .select("*, profiles!author_id(display_name, username, avatar_url, is_verified)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!post || post.status !== "published") notFound();

  if (userId && post.author_id && userId !== post.author_id) {
    const { data: b1 } = await supabase.from("blocks").select("blocked_id").eq("blocker_id", userId).eq("blocked_id", post.author_id).maybeSingle();
    const { data: b2 } = await supabase.from("blocks").select("blocker_id").eq("blocker_id", post.author_id).eq("blocked_id", userId).maybeSingle();
    if (b1 || b2) notFound();
  }

  const { data: commentsRaw } = await supabase
    .from("comments")
    .select("*, profiles!author_id(display_name, username, avatar_url)")
    .eq("post_id", id)
    .eq("status", "published")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  let comments = commentsRaw ?? [];
  if (userId) {
    const { data: b1 } = await supabase.from("blocks").select("blocked_id").eq("blocker_id", userId);
    const { data: b2 } = await supabase.from("blocks").select("blocker_id").eq("blocked_id", userId);
    const blocked = new Set([...(b1 ?? []).map((r) => r.blocked_id), ...(b2 ?? []).map((r) => r.blocker_id)]);
    if (blocked.size) comments = comments.filter((c) => !blocked.has(c.author_id));
  }

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <PostDetailClient
        post={post}
        initialComments={comments}
        currentUserId={userId}
      />
    </div>
  );
}