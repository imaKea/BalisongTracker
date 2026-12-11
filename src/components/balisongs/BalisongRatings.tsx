"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type Rating = { id: string; rating: number; comment: string | null; created_at: string; profile?: { display_name: string | null; username: string | null } | null };

export function BalisongRatings({ balisongId, currentUserId }: { balisongId: string; currentUserId: string | null }) {
  const t = useTranslations("balisongRatings");
  const [rows, setRows] = useState<Rating[]>([]);
  const [average, setAverage] = useState<number | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/balisongs/${balisongId}/ratings`, { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (res.ok) { setRows(Array.isArray(d?.ratings) ? d.ratings : []); setAverage(d.average); }
    } catch {} finally { setLoading(false); }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/balisongs/${balisongId}/ratings`, { cache: "no-store" });
        const d = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok) {
          setRows(Array.isArray(d?.ratings) ? d.ratings : []);
          setAverage(d.average);
        }
      } catch {
        // Keep any rows already rendered.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [balisongId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return;
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(`/api/balisongs/${balisongId}/ratings`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() || null }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) { setMsg(d?.error || t("failed")); return; }
      setMsg(t("saved")); setComment(""); load();
    } catch { setMsg(t("failed")); } finally { setBusy(false); }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("title")}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {average != null ? `${t("average")}: ${average.toFixed(1)} / 5 (${rows.length})` : t("noRatings")}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentUserId ? (
          <form onSubmit={submit} className="space-y-3">
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} stars`} className={`text-2xl ${n <= rating ? "text-warning" : "text-muted-foreground"}`}>★</button>
              ))}
            </div>
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("commentPlaceholder")} rows={2} />
            {msg ? <p className="text-sm text-steel">{msg}</p> : null}
            <Button type="submit" disabled={busy || !rating}>{busy ? t("saving") : t("submit")}</Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">{t("signInHint")}</p>
        )}
        {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : rows.length > 0 ? (
          <ul className="divide-y divide-outline">
            {rows.map((r) => (
              <li key={r.id} className="space-y-1 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{r.profile?.display_name || r.profile?.username || t("member")}</span>
                  <span className="text-warning">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                </div>
                {r.comment ? <p className="text-sm text-muted-foreground whitespace-pre-wrap">{r.comment}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
