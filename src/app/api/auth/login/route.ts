import { NextResponse, type NextRequest } from "next/server";
import { loginSchema } from "@/lib/validations/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { signInWithPassword } from "@/lib/auth/sign-in";
import { needsOnboarding } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalidCredentials" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";

    const ipLimit = await checkRateLimit(`login_ip:${ip}`, 30, 600);
    const emailLimit = await checkRateLimit(`login_email:${email}`, 10, 600);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const result = await signInWithPassword(email, password);
    if (!result.ok) {
      if (result.reason === "generic") {
        return NextResponse.json({ error: "generic" }, { status: 500 });
      }
      return NextResponse.json(
        { error: "invalidCredentials" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      needsOnboarding: needsOnboarding(result.profile),
    });
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
}
