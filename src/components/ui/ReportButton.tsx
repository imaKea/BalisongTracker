"use client";

import { useState } from "react";
import { reportTargetType } from "@/lib/report-targets";

export function ReportButton({
  targetType,
  targetId,
  labels,
  className,
}: {
  targetType: reportTargetType;
  targetId: string;
  labels: { report: string; reason: string; submitted: string; failed: string };
  className?: string;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    const reason = window.prompt(labels.reason);
    if (!reason?.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/moderation/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason: reason.trim() }),
      });
      setStatus(res.ok ? labels.submitted : labels.failed);
    } catch {
      setStatus(labels.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" onClick={submit} disabled={busy} className={className ?? "text-xs text-muted-foreground hover:underline"}>
        {labels.report}
      </button>
      {status ? <span className="text-xs text-muted-foreground">{status}</span> : null}
    </span>
  );
}
