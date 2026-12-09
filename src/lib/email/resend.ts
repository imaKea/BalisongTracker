import { Resend } from "resend";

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
