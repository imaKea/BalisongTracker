import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createComment,
  deleteComment,
  editComment,
  listComments,
  type ServiceResult,
} from "@/lib/services/community-comments";

function fail(result: Extract<ServiceResult<unknown>, { ok: false }>) {
  return NextResponse.json({ error: result.error }, { status: result.status });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get("postId");
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const result = await listComments(supabase, user?.id ?? null, postId, page);
    if (!result.ok) return fail(result);

    const comments = result.data;
    return postId
      ? NextResponse.json({ comments, total: comments.length })
      : NextResponse.json({ comments, total: comments.length, page });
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

    const body = (await request.json().catch(() => ({}))) as {
      postId?: string;
      content: string;
      parentId?: string;
    };
    const result = await createComment(supabase, user, body);
    if (!result.ok) return fail(result);

    return NextResponse.json({ ok: true, comment: result.data });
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

    const { id, content } = await request.json().catch(() => ({}));
    if (!id || !content) {
      return NextResponse.json({ error: "missingFields" }, { status: 400 });
    }

    const result = await editComment(supabase, user, { id, content });
    if (!result.ok) return fail(result);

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

    const id = new URL(request.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "missingCommentId" }, { status: 400 });
    }

    const result = await deleteComment(supabase, user, id);
    if (!result.ok) return fail(result);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
