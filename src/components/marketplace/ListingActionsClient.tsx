"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ListingActionsClient({
  listingId,
  isOwner,
  isBuyer,
  buyerConfirmed,
  status,
  canReview,
}: {
  listingId: string;
  isOwner: boolean;
  isBuyer: boolean;
  buyerConfirmed: boolean;
  status: string;
  canReview: boolean;
}) {
  const t = useTranslations("marketplace");
  const router = useRouter();
  const [buyerUsername, setBuyerUsername] = useState("");
  const [busy, setBusy] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);

  async function runOwnerAction(action: "mark_sold" | "renew" | "delete") {
    setBusy(true);
    try {
      const res = await fetch(`/api/marketplace/${listingId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          buyerUsername: buyerUsername.trim() || undefined,
        }),
      });
      if (res.ok) {
        if (action === "delete") {
          router.push("/marketplace");
        } else {
          router.refresh();
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmPurchase() {
    setBusy(true);
    try {
      const res = await fetch(`/api/marketplace/${listingId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_purchase" }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    setReviewError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || "Failed");
      } else {
        setComment("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {isOwner && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-2 p-4">
            {status === "active" && (
              <>
                <Input
                  placeholder={t("buyerUsername")}
                  value={buyerUsername}
                  onChange={(e) => setBuyerUsername(e.target.value)}
                  className="h-9 max-w-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => runOwnerAction("mark_sold")}
                >
                  {t("markSold")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => runOwnerAction("renew")}
                >
                  {t("renew")}
                </Button>
              </>
            )}
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => runOwnerAction("delete")}
            >
              {t("delete")}
            </Button>
          </CardContent>
        </Card>
      )}

      {isBuyer && status === "sold" && !buyerConfirmed && (
        <Card>
          <CardContent className="p-4">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={confirmPurchase}
            >
              {t("confirmPurchase")}
            </Button>
          </CardContent>
        </Card>
      )}

      {canReview && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("reviews.leaveReview")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReview} className="space-y-3">
              {reviewError && (
                <p className="text-sm text-danger">{reviewError}</p>
              )}
              <div className="space-y-1">
                <Label>{t("reviews.rating")}</Label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="select-field w-32"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} ★
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>{t("reviews.comment")}</Label>
                <Textarea
                  required
                  minLength={3}
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" disabled={busy}>
                {t("reviews.submit")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
