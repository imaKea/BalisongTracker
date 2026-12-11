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
  hasBuyer,
  buyerConfirmed,
  status,
  canReview,
}: {
  listingId: string;
  isOwner: boolean;
  isBuyer: boolean;
  hasBuyer: boolean;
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

  const [actionError, setActionError] = useState<string | null>(null);
  async function runOwnerAction(action: "mark_sold" | "renew" | "delete") {
    setActionError(null);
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || "Failed");
        return;
      }
      if (action === "delete") router.push("/marketplace");
      else router.refresh();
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
          <CardContent className="flex flex-wrap items-center gap-2 p-4 pt-4">
            {actionError && <p className="w-full text-sm text-danger">{actionError}</p>}
            {(status === "active" || ((status === "pending" || status === "sold") && !buyerConfirmed)) && <p className="w-full text-xs text-muted-foreground">Enter buyer username and send confirmation request. Listing becomes sold only after buyer confirms.</p>}
            {(status === "active" || status === "pending" || (status === "sold" && !buyerConfirmed)) && !(hasBuyer && !buyerConfirmed && status !== "sold") && (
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
                  disabled={busy || !buyerUsername.trim()}
                  onClick={() => runOwnerAction("mark_sold")}
                >
                  Send confirmation request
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

      {isBuyer && !buyerConfirmed && (status === "pending" || status === "active" || status === "sold") && (
        <Card>
          <CardContent className="p-4 pt-4 space-y-2">
            <p className="text-sm font-medium text-foreground">Seller sent you a purchase confirmation request.</p>
            <p className="text-xs text-muted-foreground">Confirm only if you actually received/bought this item. After confirmation the listing will be marked sold and you can leave a review. The listing stays visible until you confirm.</p>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={confirmPurchase}
            >
              Confirm purchase received
            </Button>
          </CardContent>
        </Card>
      )}

      {isOwner && hasBuyer && !buyerConfirmed && status !== "sold" && (
        <Card><CardContent className="space-y-3 p-4 pt-4">
          <p className="text-sm text-muted-foreground">Waiting for buyer confirmation. The buyer must open this listing and press <b>Confirm purchase received</b>.</p>
          <div className="flex flex-wrap gap-2">
            <Input placeholder={t("buyerUsername")} value={buyerUsername} onChange={(e) => setBuyerUsername(e.target.value)} className="h-9 max-w-xs" />
            <Button type="button" size="sm" variant="outline" disabled={busy || !buyerUsername.trim()} onClick={() => runOwnerAction("mark_sold")}>Resend / change buyer</Button>
          </div>
          {actionError && <p className="text-sm text-danger">{actionError}</p>}
        </CardContent></Card>
      )}
      {!canReview && status === "sold" && (isOwner || isBuyer) && (
        <Card><CardContent className="p-4 pt-4 text-sm text-muted-foreground">Review unavailable yet. Seller must send confirmation request to the buyer, then buyer must confirm purchase.</CardContent></Card>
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
