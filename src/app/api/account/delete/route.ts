import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteAccountData } from "@/lib/services/account-deletion";

const deleteAccountSchema = z.object({
  password: z.string().trim().min(1, "passwordRequired"),
});

/**
 * Permanent account deletion. Requires re-entering the account password:
 * a stolen session cookie alone is not enough to destroy the account.
 * The heavy lifting (anonymize -> storage cleanup -> auth delete, in a
 * retry-safe order) lives in lib/services/account-deletion.ts; see there
 * for exactly which data is deleted vs anonymized.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const admin = createAdminSupabaseClient();
    if (!supabase || !admin) {
      return NextResponse.json({ error: "serverError" }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`account_delete:${user.id}`, 3, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const parsed = deleteAccountSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "passwordRequired" },
        { status: 400 },
      );
    }

    // Re-verify the password against the signed-in user's real email,
    // mirroring the password-change route. Nothing is deleted on mismatch.
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.password,
    });
    if (signInError) {
      return NextResponse.json(
        { error: "currentPasswordIncorrect" },
        { status: 401 },
      );
    }

    try {
      await deleteAccountData(admin, user.id);
    } catch (err) {
      console.error(
        "[ACCOUNT_DELETE] deletion failed (safe to retry):",
        err instanceof Error ? err.message : err,
      );
      return NextResponse.json({ error: "deleteFailed" }, { status: 500 });
    }

    // The auth user no longer exists; end this session best-effort.
    await supabase.auth.signOut().catch(() => undefined);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
