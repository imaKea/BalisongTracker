"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FollowButton } from "@/components/ui/FollowButton";

type Row = { id: string; created_at: string; profile: { display_name: string | null; username: string | null; avatar_url: string | null } | null };

export function FollowListClient({ userId, initialType = "followers" }: { userId?: string; initialType?: "followers" | "following" }) {
  const t = useTranslations("followList");
  const [type, setType] = useState<"followers" | "following">(initialType);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams({ type });
        if (userId) params.set("userId", userId);
        const res = await fetch(`/api/follows?${params}`, { cache: "no-store" });
        const d = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.status === 401) { setNeedsSignIn(true); return; }
        if (!res.ok) { setError(t("failed")); return; }
        setRows(Array.isArray(d?.followers) ? d.followers : Array.isArray(d?.following) ? d.following : []);
      } catch {
        if (!cancelled) setError(t("failed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [type, userId, t, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/follows?type=following", { cache: "no-store" });
        const d = await res.json().catch(() => null);
        if (!cancelled && res.ok && Array.isArray(d?.following)) {
          setFollowingIds(new Set(d.following.map((r: { id: string }) => r.id)));
        }
      } catch {
        // Leave the follow buttons in their initial state.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const name = (r: Row) => r.profile?.display_name || r.profile?.username || t("user");

  return (
    <div className="site-container max-w-3xl space-y-4 py-10 md:py-14">
      <h1 className="display-page text-foreground">{t("title")}</h1>
      <div className="flex gap-2">
        <Button variant={type === "followers" ? "secondary" : "outline"} size="sm" onClick={() => setType("followers")}>{t("followers")}</Button>
        <Button variant={type === "following" ? "secondary" : "outline"} size="sm" onClick={() => setType("following")}>{t("following")}</Button>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">{type === "followers" ? t("followers") : t("following")}</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : needsSignIn ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">{t("signInTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("signInBody")}</p>
              <Button asChild size="sm"><Link href="/login">{t("signInButton")}</Link></Button>
            </div>
          ) : error ? (
            <div className="space-y-2"><p className="text-sm text-danger">{error}</p><Button variant="outline" size="sm" onClick={() => { setLoading(true); setError(null); setReloadKey((k) => k + 1); }}>{t("retry")}</Button></div>
          ) : rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : (
            <ul className="divide-y divide-outline">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <Link href={`/u/${encodeURIComponent(name(r))}`} className="flex min-w-0 items-center gap-3 hover:text-steel">
                    {r.profile?.avatar_url ? <img src={r.profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" /> : <div className="h-9 w-9 rounded-full bg-surface-raised" />}
                    <span className="truncate text-sm font-medium">{name(r)}</span>
                  </Link>
                  <FollowButton userId={r.id} initialFollowing={followingIds.has(r.id)} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
