import type { SupabaseClient } from "@supabase/supabase-js";
import { blockedIds, isBlockedEitherWay } from "@/lib/blocking";
import { notifyUser } from "@/lib/notifications";

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

const COMMENT_SELECT =
  "*, profiles!author_id (display_name, username, avatar_url)";
const PAGE_SIZE = 20;

async function filterBlocked(
  supabase: SupabaseClient,
  userId: string | null,
  comments: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  if (!userId) return comments;
  const blocked = new Set(await blockedIds(supabase, userId));
  if (blocked.size === 0) return comments;
  return comments.filter((c) => !blocked.has(c.author_id as string));
}

export async function listComments(
  supabase: SupabaseClient,
  userId: string | null,
  postId: string | null,
  page: number,
): Promise<ServiceResult<Record<string, unknown>[]>> {
  const query = supabase
    .from("comments")
    .select(COMMENT_SELECT)
    .in("status", ["published", "edited"]);

  if (postId) {
    const { data, error } = await query
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[COMMENTS] list by post failed:", error.message);
      return { ok: false, error: "serverError", status: 500 };
    }
    return { ok: true, data: await filterBlocked(supabase, userId, data ?? []) };
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) {
    console.error("[COMMENTS] list failed:", error.message);
    return { ok: false, error: "serverError", status: 500 };
  }
  return { ok: true, data: await filterBlocked(supabase, userId, data ?? []) };
}

export interface CreateCommentInput {
  postId?: string;
  content: string;
  parentId?: string;
}

export async function createComment(
  supabase: SupabaseClient,
  user: { id: string },
  input: CreateCommentInput,
): Promise<ServiceResult<Record<string, unknown>>> {
  const { postId, content, parentId } = input;

  if (!content?.trim()) {
    return { ok: false, error: "contentRequired", status: 400 };
  }
  if (content.length > 5000) {
    return { ok: false, error: "contentTooLong", status: 400 };
  }

  let resolvedPostId = postId;
  let parentAuthorId: string | null = null;
  if (parentId) {
    const { data: parentComment } = await supabase
      .from("comments")
      .select("id, post_id, author_id")
      .eq("id", parentId)
      .maybeSingle();
    if (!parentComment) {
      return { ok: false, error: "parentCommentNotFound", status: 404 };
    }
    resolvedPostId = parentComment.post_id;
    parentAuthorId = parentComment.author_id;
  }

  if (!resolvedPostId) {
    return { ok: false, error: "missingPostId", status: 400 };
  }

  const { data: post } = await supabase
    .from("community_posts")
    .select("id, status, deleted_at, author_id")
    .eq("id", resolvedPostId)
    .maybeSingle();
  if (!post || post.status !== "published" || post.deleted_at) {
    return { ok: false, error: "postNotFound", status: 404 };
  }
  if (await isBlockedEitherWay(supabase, user.id, post.author_id)) {
    return { ok: false, error: "blocked", status: 403 };
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({
      post_id: resolvedPostId,
      author_id: user.id,
      content: content.trim(),
      parent_id: parentId || null,
    })
    .select(COMMENT_SELECT)
    .single();

  if (error) {
    console.error("[COMMENTS] create failed:", error.message);
    return { ok: false, error: "serverError", status: 500 };
  }

  const recipientId = parentId ? parentAuthorId : post.author_id;
  if (recipientId && recipientId !== user.id) {
    const { data: me } = await supabase
      .from("profiles")
      .select("display_name, username")
      .eq("id", user.id)
      .maybeSingle();
    const myName = me?.display_name || me?.username || "Someone";
    const isReply = Boolean(parentId);
    await notifyUser({
      userId: recipientId,
      actorId: user.id,
      type: isReply ? "comment_reply" : "new_comment",
      titleEn: isReply ? "New reply" : "New comment",
      titleVi: isReply ? "Phản hồi mới" : "Bình luận mới",
      bodyEn: isReply ? `${myName} replied to your comment.` : `${myName} commented on your post.`,
      bodyVi: isReply ? `${myName} đã trả lời bình luận của bạn.` : `${myName} đã bình luận bài đăng của bạn.`,
      linkUrl: `/community/${resolvedPostId}`,
    });
  }

  return { ok: true, data: data as Record<string, unknown> };
}

export async function editComment(
  supabase: SupabaseClient,
  user: { id: string },
  input: { id: string; content: string },
): Promise<ServiceResult<null>> {
  const { data: comment } = await supabase
    .from("comments")
    .select("author_id")
    .eq("id", input.id)
    .single();

  if (!comment || comment.author_id !== user.id) {
    return { ok: false, error: "unauthorized", status: 403 };
  }

  const { error } = await supabase
    .from("comments")
    .update({ content: input.content.trim(), status: "edited" })
    .eq("id", input.id);

  if (error) {
    console.error("[COMMENTS] edit failed:", error.message);
    return { ok: false, error: "serverError", status: 500 };
  }
  return { ok: true, data: null };
}

export async function deleteComment(
  supabase: SupabaseClient,
  user: { id: string },
  id: string,
): Promise<ServiceResult<null>> {
  const { data: comment } = await supabase
    .from("comments")
    .select("author_id")
    .eq("id", id)
    .single();

  if (!comment || comment.author_id !== user.id) {
    return { ok: false, error: "unauthorized", status: 403 };
  }

  const { error } = await supabase.from("comments").delete().eq("id", id);

  if (error) {
    console.error("[COMMENTS] delete failed:", error.message);
    return { ok: false, error: "serverError", status: 500 };
  }
  return { ok: true, data: null };
}
