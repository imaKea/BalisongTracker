"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VideoEmbed } from "@/components/tricks/VideoEmbed";
import { parseVideoUrl } from "@/lib/video";

type Comment = {
  id: string;
  content: string;
  video_url: string | null;
  created_at: string;
  author_id: string;
  profile: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
};

export function TrickComments({ trickId, currentUserId }: { trickId: string; currentUserId: string | null }) {
  const t = useTranslations("trickComments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [comments, setComments] = useState<Comment[]>([]);
  const [content, setContent] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/tricks/${trickId}/comments`, { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (cancelled) return;
      setComments(res.ok && Array.isArray(d?.comments) ? d.comments : []);
    })();
    return () => { cancelled = true; };
  }, [trickId]);

  async function submit() {
    if (!content.trim() && !videoUrl.trim()) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/tricks/${trickId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, video_url: videoUrl || null }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) { setError(d?.error || t("failed")); return; }
      if (d?.comment) setComments((p) => [d.comment, ...p]);
      setContent(""); setVideoUrl("");
    } catch { setError(t("failed")); } finally { setBusy(false); }
  }

  async function remove(commentId: string) {
    if (!confirm(t("confirmDelete"))) return;
    const res = await fetch(`/api/tricks/${trickId}/comments?commentId=${encodeURIComponent(commentId)}`, { method: "DELETE" });
    if (res.ok) setComments((p) => p.filter((c) => c.id !== commentId));
  }

  const fmt = (d: string) => new Date(d).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", { day: "2-digit", month: "short", year: "numeric" });
  const name = (c: Comment) => c.profile?.display_name || c.profile?.username || tc("member");

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{t("title")}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {currentUserId ? (
          <div className="space-y-2 rounded-lg border border-outline p-3">
            <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder={t("placeholder")} className="min-h-20 w-full rounded-md border border-outline bg-surface px-3 py-2 text-sm" />
            <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder={t("videoPlaceholder")} className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-sm" />
            <p className="text-xs text-muted-foreground">{t("videoHint")}</p>
            {error ? <p className="text-xs text-danger">{error}</p> : null}
            <Button size="sm" onClick={submit} disabled={busy || (!content.trim() && !videoUrl.trim())}>{busy ? tc("saving") : t("post")}</Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("signInToComment")}</p>
        )}

        {comments.length === 0 ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : (
          <ul className="space-y-4">
            {comments.map((c) => {
              const parsed = c.video_url ? parseVideoUrl(c.video_url) : null;
              return (
                <li key={c.id} className="rounded-lg border border-outline p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {c.profile?.avatar_url ? <img src={c.profile.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" /> : <div className="h-7 w-7 rounded-full bg-surface-raised" />}
                      <Link href={`/u/${encodeURIComponent(c.profile?.username || c.profile?.display_name || c.author_id)}`} className="text-sm font-medium hover:text-steel">{name(c)}</Link>
                      <span className="text-xs text-muted-foreground">{fmt(c.created_at)}</span>
                    </div>
                    {currentUserId === c.author_id ? <button onClick={() => remove(c.id)} className="text-xs text-danger hover:underline">{tc("delete")}</button> : null}
                  </div>
                  {c.content && c.content !== "(video)" ? <p className="whitespace-pre-wrap text-sm text-foreground">{c.content}</p> : null}
                  {parsed ? (
                    <div className="mt-3">
                      <VideoEmbed title={name(c)} url={parsed.url} platform={parsed.platform} embedUrl={parsed.embedUrl} thumbnailUrl={parsed.thumbnailUrl} watchLabel={tc("watchOn") ?? "Watch on"} />
                    </div>
                  ) : c.video_url ? (
                    <a href={c.video_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-primary hover:underline break-all">{c.video_url}</a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
