"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Flag, X } from "lucide-react";

export function ReportButton({
  targetType,
  targetId,
  isAuthenticated,
}: {
  targetType: "listing" | "review" | "profile" | "trick";
  targetId: string;
  isAuthenticated: boolean;
}) {
  const t = useTranslations("marketplace");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!isAuthenticated) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      if (res.ok) {
        setDone(true);
        setReason("");
        setDetails("");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
          <Flag className="h-3.5 w-3.5" />
          {t("report")}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-outline bg-card p-6 shadow-[0_24px_80px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-display text-lg font-semibold">
              {t("report")}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          {done ? (
            <p className="mt-4 text-sm text-success">{t("reportSubmitted")}</p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div className="space-y-1">
                <Label>Reason</Label>
                <Input
                  required
                  minLength={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Scam, prohibited item, mislabeled clone..."
                />
              </div>
              <div className="space-y-1">
                <Label>Details (optional)</Label>
                <Textarea
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" disabled={loading}>
                {t("report")}
              </Button>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
