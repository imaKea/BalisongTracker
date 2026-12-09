"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

type ListType = "using" | "collection" | "wishlist" | "want_to_trade";

const LIST_TYPES: ListType[] = [
  "using",
  "collection",
  "wishlist",
  "want_to_trade",
];

export function QuickAddCollection({
  balisongId,
  initialLists,
  isAuthenticated,
}: {
  balisongId: string;
  initialLists: ListType[];
  isAuthenticated: boolean;
}) {
  const t = useTranslations("collection");
  const tNav = useTranslations("nav");
  const [activeLists, setActiveLists] = useState<ListType[]>(initialLists);
  const [busy, setBusy] = useState<ListType | null>(null);

  if (!isAuthenticated) {
    return (
      <Button asChild variant="outline" size="sm">
        <Link href="/login">{tNav("login")}</Link>
      </Button>
    );
  }

  async function toggleList(listType: ListType) {
    if (busy) return;
    setBusy(listType);
    const exists = activeLists.includes(listType);

    try {
      const res = await fetch("/api/collection", {
        method: exists ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ balisongId, listType }),
      });
      if (res.ok) {
        setActiveLists((prev) =>
          exists ? prev.filter((l) => l !== listType) : [...prev, listType]
        );
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {LIST_TYPES.map((lt) => {
        const active = activeLists.includes(lt);
        return (
          <Button
            key={lt}
            type="button"
            size="sm"
            variant={active ? "default" : "outline"}
            disabled={busy === lt}
            onClick={() => toggleList(lt)}
          >
            {active && <Check className="h-3.5 w-3.5" />}
            {t(`lists.${lt}`)}
          </Button>
        );
      })}
    </div>
  );
}
