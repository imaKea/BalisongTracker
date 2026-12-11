"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "./button";

type MuteButtonProps = {
  userId: string;
  username?: string;
  displayName?: string;
  initialMuted?: boolean;
};

export function MuteButton({ userId, initialMuted = false }: MuteButtonProps) {
  const t = useTranslations("common");
  const [isMuted, setIsMuted] = useState(initialMuted);
  const [loading, setLoading] = useState(false);

  const toggleMute = async () => {
    setLoading(true);
    try {
      const method = isMuted ? "DELETE" : "POST";
      const res = await fetch("/api/mutes", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mutedId: userId }),
      });
      if (res.ok) setIsMuted(!isMuted);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={toggleMute} disabled={loading} size="sm" variant="outline" className="rounded-lg px-3 py-1.5 text-sm font-medium">
      {loading ? "..." : isMuted ? (t("muted") || "Muted") : (t("mute") || "Mute")}
    </Button>
  );
}