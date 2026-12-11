import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { isBlockedEitherWay } from "@/lib/blocking";
import { notifyUser } from "@/lib/notifications";

interface CreateCommentData {
  postId?: string;
  content: string;
  parentId?: string; // For replies: ID of the comment being replied to
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get("postId");
    const page = searchParams.get("page") || "1";
    const pageSize = 20;

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Fetch comments for a post
    if (postId) {
      const { data, error, count } = await supabase
        .from("comments")
        .select("*, profiles!author_id (display_name, username, avatar_url)", { count: "exact" })
        .eq("post_id", postId)
        .in("status", ["published", "edited"])
        .order("created_at", { ascending: true });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      let comments = data ?? [];
      if (user) {
        const { data: b1 } = await supabase.from("blocks").select("blocked_id").eq("blocker_id", user.id);
        const { data: b2 } = await supabase.from("blocks").select("blocker_id").eq("blocked_id", user.id);
        const blocked = new Set([...(b1 ?? []).map((r) => r.blocked_id), ...(b2 ?? []).map((r) => r.blocker_id)]);
        if (blocked.size) comments = comments.filter((c) => !blocked.has(c.author_id));
      }
      return NextResponse.json({
        comments,
        total: comments.length,
      });
    }

    // If no postId, fetch all top-level comments (for global comment viewing)
    const { data, error, count } = await supabase
      .from("comments")
      .select("*, profiles!author_id (display_name, username, avatar_url)", { count: "exact" })
      .in("status", ["published", "edited"])
      .order("created_at", { ascending: false })
      .range((Number(page) - 1) * pageSize, Number(page) * pageSize - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let comments = data ?? [];
    if (user) {
      const { data: b1 } = await supabase.from("blocks").select("blocked_id").eq("blocker_id", user.id);
      const { data: b2 } = await supabase.from("blocks").select("blocker_id").eq("blocked_id", user.id);
      const blocked = new Set([...(b1 ?? []).map((r) => r.blocked_id), ...(b2 ?? []).map((r) => r.blocker_id)]);
      if (blocked.size) comments = comments.filter((c) => !blocked.has(c.author_id));
    }
    return NextResponse.json({
      comments,
      total: comments.length,
      page: Number(page),
    });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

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

    const rl = await checkRateLimit(`comment:${user.id}`, 20, 600);
    if (!rl.allowed) return NextResponse.json({ error: "rateLimited" }, { status: 429 });

    const { postId, content, parentId } = (await request.json()) as CreateCommentData;

    if (!content?.trim()) {
      return NextResponse.json({ error: "contentRequired" }, { status: 400 });
    }
    if (content.length > 5000) {
      return NextResponse.json({ error: "contentTooLong" }, { status: 400 });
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
        return NextResponse.json({ error: "parentCommentNotFound" }, { status: 404 });
      }
      resolvedPostId = parentComment.post_id;
      parentAuthorId = parentComment.author_id;
    }

    if (!resolvedPostId) {
      return NextResponse.json({ error: "missingPostId" }, { status: 400 });
    }

    // Ensure post exists and is published
    const { data: post } = await supabase
      .from("community_posts")
      .select("id, status, deleted_at, author_id")
      .eq("id", resolvedPostId)
      .maybeSingle();
    if (!post || post.status !== "published" || post.deleted_at) {
      return NextResponse.json({ error: "postNotFound" }, { status: 404 });
    }
    if (await isBlockedEitherWay(supabase, user.id, post.author_id)) {
      return NextResponse.json({ error: "blocked" }, { status: 403 });
    }

    const { data, error } = await supabase
      .from("comments")
      .insert({
        post_id: resolvedPostId,
        author_id: user.id,
        content: content.trim(),
        parent_id: parentId || null,
      })
      .select("*, profiles!author_id(display_name, username, avatar_url)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const recipientId = parentId ? parentAuthorId : post.author_id;
    if (recipientId && recipientId !== user.id) {
      const { data: me } = await supabase.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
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

    return NextResponse.json({ ok: true, comment: data });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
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

    const { id, content } = await request.json();

    if (!id || !content) {
      return NextResponse.json({ error: "missingFields" }, { status: 400 });
    }

    // Check authorization - only author can edit
    const { data: comment } = await supabase
      .from("comments")
      .select("author_id")
      .eq("id", id)
      .single();

    if (!comment || comment.author_id !== user.id) {
      return NextResponse.json({ error: "unauthorized" }, { status: 403 });
    }

    const { error } = await supabase
      .from("comments")
      .update({ content: content.trim(), status: "edited" })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "missingCommentId" }, { status: 400 });
    }

    // Check authorization - only author can delete
    const { data: comment } = await supabase
      .from("comments")
      .select("author_id")
      .eq("id", id)
      .single();

    if (!comment || comment.author_id !== user.id) {
      return NextResponse.json({ error: "unauthorized" }, { status: 403 });
    }

    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
