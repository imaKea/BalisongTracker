import { Resend } from "resend";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

export async function sendTakedownEmail(params: {
  name: string;
  replyTo: string;
  subject: string;
  message: string;
}) {
  const resend = getResendClient();
  const from =
    process.env.RESEND_FROM_EMAIL || "BalisongTracker <onboarding@resend.dev>";
  const adminEmail = process.env.ADMIN_CONTACT_EMAIL;

  if (!resend || !adminEmail) {
    if (process.env.NODE_ENV !== "production") {
      console.info("[DEV TAKEDOWN EMAIL]", params);
      return { ok: true as const };
    }
    return { ok: false as const, error: "Email service is not configured" };
  }

  const { error } = await resend.emails.send({
    from,
    to: adminEmail,
    replyTo: params.replyTo,
    subject: `[Takedown / Contact] ${params.subject}`,
    text: `From: ${params.name} <${params.replyTo}>\n\n${params.message}`,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    const isQuota =
      msg.includes("quota") ||
      msg.includes("rate limit") ||
      msg.includes("daily");
    return {
      ok: false as const,
      quotaExceeded: isQuota,
      error: error.message,
    };
  }

  return { ok: true as const };
}

export async function sendOptionalNotificationEmail(params: { userId: string; type: string; title: string; body?: string; linkUrl?: string }) {
  try {
    const resend = getResendClient();
    if (!resend) return;
    const admin = createAdminSupabaseClient();
    if (!admin) return;
    const { data: pref } = await admin.from("notification_preferences").select("email_enabled").eq("user_id", params.userId).maybeSingle();
    if (!pref?.email_enabled) return;
    const { data: userRes } = await admin.auth.admin.getUserById(params.userId);
    const email = userRes?.user?.email;
    if (!email) return;
    const from = process.env.RESEND_FROM_EMAIL || "BalisongTracker <onboarding@resend.dev>";
    const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const link = params.linkUrl ? (params.linkUrl.startsWith("http") ? params.linkUrl : `${base}${params.linkUrl}`) : base;
    await resend.emails.send({
      from,
      to: email,
      subject: `[BalisongTracker] ${params.title}`,
      text: `${params.title}\n\n${params.body ?? ""}\n\n${link}`,
    });
  } catch (e) {
    console.error("[notify-email] failed", e);
  }
}
