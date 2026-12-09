import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validations/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { signInWithPassword } from "@/lib/auth/sign-in";
import { needsOnboarding } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { error: issue?.message || "generic" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";

    const ipLimit = await checkRateLimit(`register_ip:${ip}`, 10, 3600);
    const emailLimit = await checkRateLimit(
      `register_email:${email}`,
      3,
      3600
    );
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    const { data: regSetting } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "registration_enabled")
      .maybeSingle();

    if (regSetting && regSetting.value === false) {
      return NextResponse.json(
        { error: "registrationDisabled" },
        { status: 403 }
      );
    }

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (createError || !created.user) {
      const message = createError?.message?.toLowerCase() ?? "";
      if (
        message.includes("already") ||
        message.includes("registered") ||
        message.includes("exists")
      ) {
        return NextResponse.json({ error: "emailTaken" }, { status: 409 });
      }
      console.error("[REGISTER] createUser error:", createError?.message);
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    // Sign the new account in right away; there is no verification step.
    const signIn = await signInWithPassword(email, password);
    if (!signIn.ok) {
      console.error("[REGISTER] sign-in after create failed:", signIn.reason);
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      needsOnboarding: needsOnboarding(signIn.profile),
    });
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
}
