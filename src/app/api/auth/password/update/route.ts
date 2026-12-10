import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1, "missingFields"),
  newPassword: z.string().min(8, "passwordTooShort").max(72, "passwordTooLong"),
});

export async function POST(request: Request) {
  try {
    const parsed = passwordUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "generic" },
        { status: 400 }
      );
    }
    const { currentPassword, newPassword } = parsed.data;

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const ipLimit = await checkRateLimit(`password_change_ip:${ip}`, 5, 600);
    if (!ipLimit.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
      return NextResponse.json({ error: "generic" }, { status: 401 });
    }

    // Verify the current password against the signed-in user's real email.
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (signInError) {
      return NextResponse.json(
        { error: "currentPasswordIncorrect" },
        { status: 401 }
      );
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (updateError) {
      console.error("[PASSWORD] updateUser error:", updateError.message);
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
}
