"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type Report = { id: string; target_type: string; target_id: string; reason: string; status: string; created_at: string; resolution: string | null };
type Appeal = { id: string; reason: string; status: string; created_at: string; moderator_response: string | null; resolution: string | null };

export function ModerationClient() {
  const t = useTranslations("moderationCenter");
  const locale = useLocale();
  const [reports, setReports] = useState<Report[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appealReason, setAppealReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const [r, a] = await Promise.all([
        fetch("/api/moderation/reports", { cache: "no-store" }).then((x) => x.json()),
        fetch("/api/moderation/appeals", { cache: "no-store" }).then((x) => x.json()),
      ]);
      if (r.error || a.error) { setError(t("failedLoad")); return; }
      setReports(Array.isArray(r.reports) ? r.reports : []);
      setAppeals(Array.isArray(a.appeals) ? a.appeals : []);
    } catch {
      setError(t("failedLoad"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [r, a] = await Promise.all([
          fetch("/api/moderation/reports", { cache: "no-store" }).then((x) => x.json()),
          fetch("/api/moderation/appeals", { cache: "no-store" }).then((x) => x.json()),
        ]);
        if (cancelled) return;
        if (r?.error || a?.error) { setError(t("failedLoad")); return; }
        setReports(Array.isArray(r?.reports) ? r.reports : []);
        setAppeals(Array.isArray(a?.appeals) ? a.appeals : []);
      } catch {
        if (!cancelled) setError(t("failedLoad"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [t]);

  async function submitAppeal(e: React.FormEvent) {
    e.preventDefault();
    if (!appealReason.trim()) return;
    setSubmitting(true); setMsg(null);
    try {
      const res = await fetch("/api/moderation/appeals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: appealReason.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg(data?.error || t("failed")); return; }
      setAppealReason("");
      setMsg(t("submitted"));
      load();
    } catch {
      setMsg(t("failed"));
    } finally {
      setSubmitting(false);
    }
  }

  const fmt = (d: string) => new Date(d).toLocaleString(locale === "vi" ? "vi-VN" : "en-US");
  const statusLabel = (s: string) =>
    ({ pending: t("status.pending"), resolved: t("status.resolved"), rejected: t("status.rejected"), dismissed: t("status.dismissed") } as Record<string, string>)[s] ?? s;
  const targetLabel = (v: string) =>
    ({ profile: t("targets.profile"), post: t("targets.post"), comment: t("targets.comment"), listing: t("targets.listing"), trick: t("targets.trick") } as Record<string, string>)[v] ?? v;

  return (
    <div className="site-container max-w-3xl space-y-6 py-10 md:py-14">
      <h1 className="display-page text-foreground">{t("title")}</h1>
      {loading ? <p className="text-sm text-muted-foreground">{t("loading")}</p> : error ? (
        <div className="space-y-2"><p className="text-sm text-danger">{error}</p><Button variant="outline" size="sm" onClick={load}>{t("retry")}</Button></div>
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("myReports")}</CardTitle></CardHeader>
            <CardContent>
              {reports.length === 0 ? <p className="text-sm text-muted-foreground">{t("noReports")}</p> : (
                <ul className="divide-y divide-outline">
                  {reports.map((r) => (
                    <li key={r.id} className="space-y-1 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium">{targetLabel(r.target_type)} · {statusLabel(r.status)}</span>
                        <span className="text-xs text-muted-foreground">{fmt(r.created_at)}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{r.reason}</p>
                      {r.resolution ? <p className="text-xs text-steel">{t("resolution")}: {r.resolution}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">{t("myAppeals")}</CardTitle></CardHeader>
            <CardContent>
              {appeals.length === 0 ? <p className="text-sm text-muted-foreground">{t("noAppeals")}</p> : (
                <ul className="divide-y divide-outline">
                  {appeals.map((a) => (
                    <li key={a.id} className="space-y-1 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium">{statusLabel(a.status)}</span>
                        <span className="text-xs text-muted-foreground">{fmt(a.created_at)}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{a.reason}</p>
                      {a.moderator_response ? <p className="text-sm text-foreground">{t("moderator")}: {a.moderator_response}</p> : null}
                      {a.resolution ? <p className="text-xs text-steel">{t("resolution")}: {a.resolution}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={submitAppeal} className="mt-4 space-y-3 border-t border-outline pt-4">
                <Textarea value={appealReason} onChange={(e) => setAppealReason(e.target.value)} placeholder={t("appealReason")} rows={3} />
                {msg ? <p className="text-sm text-steel">{msg}</p> : null}
                <Button type="submit" disabled={submitting || !appealReason.trim()}>{submitting ? t("submitting") : t("submitAppeal")}</Button>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
