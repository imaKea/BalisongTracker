"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "./button";

type FollowButtonProps = {
  userId: string;
  initialFollowing?: boolean;
};

export function FollowButton({ userId, initialFollowing = false }: FollowButtonProps) {
  const t = useTranslations("common");
  // `initialFollowing` can arrive after mount (the list loads it separately),
  // so the prop stays the source of truth until the user toggles it here.
  const [override, setOverride] = useState<boolean | null>(null);
  const isFollowing = override ?? initialFollowing;
  const [loading, setLoading] = useState(false);

  const toggleFollow = async () => {
    setLoading(true);
    try {
      const method = isFollowing ? "DELETE" : "POST";
      const res = await fetch("/api/follows", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followingId: userId }),
      });
      if (res.ok) setOverride(!isFollowing);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={toggleFollow} disabled={loading} size="sm" variant="secondary" className="rounded-lg px-3 py-1.5 text-sm font-medium">
      {loading ? "..." : isFollowing ? t("following") : t("follow")}
    </Button>
  );
}