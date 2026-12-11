"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "./button";

type BlockButtonProps = {
  userId: string;
  username?: string;
  displayName?: string;
  initialBlocked?: boolean;
};

export function BlockButton({ userId, initialBlocked = false }: BlockButtonProps) {
  const t = useTranslations("common");
  const [isBlocked, setIsBlocked] = useState(initialBlocked);
  const [loading, setLoading] = useState(false);

  const toggleBlock = async () => {
    setLoading(true);
    try {
      const method = isBlocked ? "DELETE" : "POST";
      const res = await fetch("/api/blocks", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blockedId: userId }),
      });
      if (res.ok) setIsBlocked(!isBlocked);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={toggleBlock} disabled={loading} size="sm" variant="outline" className="rounded-lg px-3 py-1.5 text-sm font-medium">
      {loading ? "..." : isBlocked ? (t("blocked") || "Blocked") : (t("block") || "Block")}
    </Button>
  );
}