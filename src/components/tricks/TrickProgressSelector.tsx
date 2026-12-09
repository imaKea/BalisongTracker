"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export type ProgressStatus =
  | "not_started"
  | "want_to_learn"
  | "practicing"
  | "landed"
  | "mastered";

const STATUS_OPTIONS: ProgressStatus[] = [
  "not_started",
  "want_to_learn",
  "practicing",
  "landed",
  "mastered",
];

const STATUS_STYLES: Record<ProgressStatus, string> = {
  not_started: "border-outline bg-surface-raised text-muted-foreground",
  want_to_learn: "border-warning/40 bg-warning/10 text-warning",
  practicing: "border-info/40 bg-info/10 text-info",
  landed: "border-success/40 bg-success/10 text-success",
  mastered: "border-primary bg-primary text-on-primary",
};

export function TrickProgressSelector({
  trickId,
  initialStatus,
  isAuthenticated,
  onStatusChange,
}: {
  trickId: string;
  initialStatus: ProgressStatus;
  isAuthenticated: boolean;
  onStatusChange?: (next: ProgressStatus) => void;
}) {
  const t = useTranslations("tricks");
  const [status, setStatus] = useState<ProgressStatus>(initialStatus);
  const [saving, setSaving] = useState(false);

  if (!isAuthenticated) {
    return (
      <Button asChild variant="outline" size="sm">
        <Link href="/login">{t("signInToTrack")}</Link>
      </Button>
    );
  }

  async function handleSelect(next: ProgressStatus) {
    if (next === status || saving) return;
    const prev = status;
    setStatus(next);
    setSaving(true);
    try {
      const res = await fetch(`/api/tricks/${trickId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        setStatus(prev);
      } else {
        onStatusChange?.(next);
      }
    } catch {
      setStatus(prev);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("progress.label")}>
      {STATUS_OPTIONS.map((opt) => {
        const active = status === opt;
        return (
          <button
            key={opt}
            type="button"
            disabled={saving}
            onClick={() => handleSelect(opt)}
            className={`min-h-11 cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 ${
              active
                ? STATUS_STYLES[opt]
                : "border-outline bg-transparent text-muted-foreground hover:border-steel/50 hover:bg-surface-raised"
            }`}
          >
            {t(`progress.${opt}`)}
          </button>
        );
      })}
    </div>
  );
}
