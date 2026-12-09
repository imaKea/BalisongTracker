import { NextResponse } from "next/server";
import { takedownSchema } from "@/lib/validations/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendTakedownEmail } from "@/lib/email/resend";
import { sanitizeText } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const limit = await checkRateLimit(`takedown_ip:${ip}`, 5, 3600);
    if (!limit.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = takedownSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidInput" }, { status: 400 });
    }

    const result = await sendTakedownEmail({
      name: sanitizeText(parsed.data.name),
      replyTo: parsed.data.email,
      subject: sanitizeText(parsed.data.subject),
      message: sanitizeText(parsed.data.message),
    });

    if (!result.ok) {
      return NextResponse.json({ error: "sendFailed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "sendFailed" }, { status: 500 });
  }
}
