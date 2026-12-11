"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type NotificationRow = {
  id: string;
  type: string;
  title_en: string;
  title_vi: string | null;
  body_en: string | null;
  body_vi: string | null;
  link_url: string | null;
  created_at: string;
  read_at: string | null;
};

export default function NotificationsPage() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [category, setCategory] = useState("all");
  const [prefs, setPrefs] = useState<Record<string, boolean> | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  async function loadPrefs() {
    try {
      const res = await fetch("/api/notifications/preferences", { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.preferences) setPrefs(d.preferences);
    } catch {}
  }

  async function savePrefs() {
    if (!prefs) return;
    setPrefsBusy(true);
    try {
      const res = await fetch("/api/notifications/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(prefs) });
      if (res.ok) setPrefsOpen(false);
    } finally { setPrefsBusy(false); }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [res] = await Promise.all([
          fetch("/api/notifications", { cache: "no-store" }),
          loadPrefs(),
        ]);
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.status === 401) { setNeedsSignIn(true); return; }
        if (!res.ok) { setError(t("failedLoad")); return; }
        setItems(Array.isArray(data?.notifications) ? data.notifications : []);
      } catch {
        if (!cancelled) setError(t("failedLoad"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [t, reloadKey]);

  async function markAllRead() {
    const res = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ read_all: true }) });
    if (res.ok) setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
  }

  async function markOneRead(id: string) {
    const res = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (res.ok) setItems((prev) => prev.map((n) => n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n));
  }

  async function deleteOne(id: string) {
    const res = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) setItems((prev) => prev.filter((n) => n.id !== id));
  }

  const title = (n: NotificationRow) => (locale === "vi" ? n.title_vi || n.title_en : n.title_en);
  const body = (n: NotificationRow) => (locale === "vi" ? n.body_vi || n.body_en : n.body_en);

  const visible = items
    .filter((n) => filter !== "unread" || !n.read_at)
    .filter((n) => category === "all" || n.type === category);
  const categories = ["all", ...new Set(items.map((n) => n.type))];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <div className="mb-6 space-y-3">
        <div>
          <h1 className="display-page text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("unreadCount", { count: unread })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant={filter === "all" ? "secondary" : "outline"} size="sm" onClick={() => setFilter("all")}>{t("all")}</Button>
          <Button type="button" variant={filter === "unread" ? "secondary" : "outline"} size="sm" onClick={() => setFilter("unread")}>{t("filterUnread")}</Button>
          <Button type="button" variant="outline" size="sm" onClick={markAllRead} disabled={unread === 0 || needsSignIn}>{t("markAllRead")}</Button>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("category")} className="select-field max-w-40">
            {categories.map((c) => <option key={c} value={c}>{c === "all" ? t("all") : c}</option>)}
          </select>
          <Button type="button" variant="outline" size="sm" onClick={() => setPrefsOpen((v) => !v)}>{t("preferences")}</Button>
        </div>
      </div>

      {prefsOpen && prefs ? (
        <Card className="mb-4">
          <CardHeader><CardTitle className="text-base">{t("preferencesTitle")}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(prefs).map(([k, v]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={v} onChange={(e) => setPrefs((p) => p ? { ...p, [k]: e.target.checked } : p)} />
                  <span className="capitalize">{k.replace(/_/g, " ")}</span>
                </label>
              ))}
            </div>
            <Button type="button" size="sm" onClick={savePrefs} disabled={prefsBusy}>{prefsBusy ? t("saving") : t("save")}</Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="pt-5">
          {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : needsSignIn ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">{t("signInTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("signInBody")}</p>
              <Button asChild size="sm"><Link href="/login">{t("signInButton")}</Link></Button>
            </div>
          ) : error ? (
            <div className="space-y-2"><p className="text-sm text-danger">{error}</p><Button type="button" variant="outline" size="sm" onClick={() => { setLoading(true); setError(null); setReloadKey((k) => k + 1); }}>{t("retry")}</Button></div>
          ) : visible.length === 0 ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : (
            <ul className="divide-y divide-outline">
              {visible.map((n) => (
                <li key={n.id} className={`flex items-start justify-between gap-3 py-3 ${n.read_at ? "opacity-70" : ""}`}>
                  <div className="min-w-0">
                    {n.link_url ? (
                      <Link href={n.link_url} onClick={() => markOneRead(n.id)} className="text-sm font-medium text-foreground hover:text-steel">
                        {title(n)}
                      </Link>
                    ) : (
                      <p className="text-sm font-medium text-foreground">{title(n)}</p>
                    )}
                    {body(n) ? <p className="mt-0.5 text-sm text-muted-foreground">{body(n)}</p> : null}
                    <p className="mt-1 text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")} · {n.type}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {!n.read_at ? <Button type="button" size="sm" variant="ghost" onClick={() => markOneRead(n.id)}>{t("markRead")}</Button> : null}
                    <Button type="button" size="sm" variant="ghost" onClick={() => deleteOne(n.id)}>{t("delete")}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
