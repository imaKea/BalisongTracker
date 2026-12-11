"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Row = { id: string; created_at: string; profile: { display_name: string | null; username: string | null; avatar_url: string | null } | null };

export function BlockedUsersClient() {
  const t = useTranslations("blocked");
  const locale = useLocale();
  const [blocked, setBlocked] = useState<Row[]>([]);
  const [muted, setMuted] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const [b, m] = await Promise.all([
        fetch("/api/blocks", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/mutes", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (b.error || m.error) { setError(t("failed")); return; }
      setBlocked(Array.isArray(b.blocked) ? b.blocked : []);
      setMuted(Array.isArray(m.muted) ? m.muted : []);
    } catch {
      setError(t("failed"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [b, m] = await Promise.all([
          fetch("/api/blocks", { cache: "no-store" }).then((r) => r.json()),
          fetch("/api/mutes", { cache: "no-store" }).then((r) => r.json()),
        ]);
        if (cancelled) return;
        if (b?.error || m?.error) { setError(t("failed")); return; }
        setBlocked(Array.isArray(b?.blocked) ? b.blocked : []);
        setMuted(Array.isArray(m?.muted) ? m.muted : []);
      } catch {
        if (!cancelled) setError(t("failed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [t]);

  async function unblock(id: string) {
    const res = await fetch("/api/blocks", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blockedId: id }) });
    if (res.ok) setBlocked((p) => p.filter((r) => r.id !== id));
  }

  async function unmute(id: string) {
    const res = await fetch("/api/mutes", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mutedId: id }) });
    if (res.ok) setMuted((p) => p.filter((r) => r.id !== id));
  }

  const name = (r: Row) => r.profile?.display_name || r.profile?.username || t("user");

  return (
    <div className="site-container max-w-3xl space-y-6 py-10 md:py-14">
      <h1 className="display-page text-foreground">{t("title")}</h1>
      {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : error ? (
        <div className="space-y-2"><p className="text-sm text-danger">{error}</p><Button variant="outline" size="sm" onClick={load}>{t("retry")}</Button></div>
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("blockedTitle")}</CardTitle></CardHeader>
            <CardContent>
              {blocked.length === 0 ? <p className="text-sm text-muted-foreground">{t("noBlocked")}</p> : (
                <ul className="divide-y divide-outline">
                  {blocked.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <Link href={`/u/${encodeURIComponent(name(r))}`} className="truncate text-sm font-medium hover:text-steel">{name(r)}</Link>
                      <Button variant="outline" size="sm" onClick={() => unblock(r.id)}>{t("unblock")}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("mutedTitle")}</CardTitle></CardHeader>
            <CardContent>
              {muted.length === 0 ? <p className="text-sm text-muted-foreground">{t("noMuted")}</p> : (
                <ul className="divide-y divide-outline">
                  {muted.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <Link href={`/u/${encodeURIComponent(name(r))}`} className="truncate text-sm font-medium hover:text-steel">{name(r)}</Link>
                      <Button variant="outline" size="sm" onClick={() => unmute(r.id)}>{t("unmute")}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
