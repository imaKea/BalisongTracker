"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function ReviewReplyForm({ reviewId }: { reviewId: string }) {
  const t = useTranslations("marketplace.reviews");
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, reply }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error || "failed");
        return;
      }
      setReply("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-2 border-l-2 border-outline pl-3">
      <Textarea
        required
        minLength={2}
        maxLength={1000}
        rows={2}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder={t("replyPlaceholder")}
      />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
      <Button type="submit" size="sm" variant="outline" disabled={busy}>
        {t("replySubmit")}
      </Button>
    </form>
  );
}
