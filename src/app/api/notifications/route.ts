import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "serverError" },
        { status: 500 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "unauthorized" },
        { status: 401 }
      );
    }

    const rl = await checkRateLimit(`notifications:${user.id}`, 60, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    // Log if data is empty but user exists (indicates a problem)
    if (!data && user.id) {
      console.warn(
        "[Notifications] Empty notification list for user",
        user.id
      );
    }

    return NextResponse.json({ notifications: data ?? [] });
  } catch (err) {
    console.error("[Notifications] GET error:", err);
    return NextResponse.json(
      { error: "serverError" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "serverError" },
        { status: 500 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "unauthorized" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as { id?: string; read_all?: boolean };
    const now = new Date().toISOString();

    if (body?.read_all) {
      // Mark all as read
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: now })
        .eq("user_id", user.id)
        .is("read_at", null);

      if (error) {
        console.error("[Notifications] Mark all read error:", error);
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true });
    }

    if (body?.id) {
      // Mark single notification as read
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: now })
        .eq("id", body.id)
        .eq("user_id", user.id);

      if (error) {
        console.error("[Notifications] Mark one read error:", error);
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  } catch (err) {
    console.error("[Notifications] PATCH error:", err);
    return NextResponse.json(
      { error: "serverError" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "serverError" },
        { status: 500 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "missingNotificationId" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("[Notifications] Delete error:", error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Notifications] DELETE error:", err);
    return NextResponse.json(
      { error: "serverError" },
      { status: 500 }
    );
  }
}