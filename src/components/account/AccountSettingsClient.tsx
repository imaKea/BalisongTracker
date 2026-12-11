"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type SessionRow = {
  id: string;
  current?: boolean;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  user_agent?: string | null;
  ip?: string | null;
};

type AccountRequest = {
  id: string;
  kind: string;
  status: string;
  created_at: string;
};

export function AccountSettingsClient({ email, profileHandle }: { email: string | null; profileHandle?: string }) {
  const locale = useLocale();
  const t = useTranslations("account.settings");
  const tCommon = useTranslations("common");
  const tDanger = useTranslations("account.dangerZone");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [requests, setRequests] = useState<AccountRequest[]>([]);

  async function loadRequests() {
    const res = await fetch("/api/account/requests", { cache: "no-store" });
    const d = await res.json().catch(() => null);
    if (res.ok && Array.isArray(d?.requests)) setRequests(d.requests);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [sRes, rRes] = await Promise.all([
        fetch("/api/account/sessions", { cache: "no-store" }),
        fetch("/api/account/requests", { cache: "no-store" }),
      ]);
      const [s, r] = await Promise.all([
        sRes.json().catch(() => null),
        rRes.json().catch(() => null),
      ]);
      if (cancelled) return;
      if (Array.isArray(s?.sessions)) setSessions(s.sessions);
      if (rRes.ok && Array.isArray(r?.requests)) setRequests(r.requests);
    })()
      .catch(() => {})
      .finally(() => { if (!cancelled) setSessionsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function revokeSession(id: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/account/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: id }) });
      const d = await res.json().catch(() => null);
      setMsg(res.ok ? t("revoked") : (d?.error || t("revokeFailed")));
      if (res.ok) setSessions((p) => p.filter((x) => x.id !== id));
    } finally {
      setBusy(false);
    }
  }

  async function requestExport() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/account/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "export" }) });
      if (res.ok) {
        setMsg(t("exportSubmitted"));
        await loadRequests();
      }
    } finally {
      setBusy(false);
    }
  }

  async function requestDelete() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/account/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "delete" }) });
      if (res.ok) {
        setMsg(t("deleteSubmitted"));
        await loadRequests();
      }
    } finally {
      setBusy(false);
    }
  }

  async function logoutOthers() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/account/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope: "others" }) });
      const data = await res.json().catch(() => null);
      setMsg(res.ok ? t("othersSignedOut") : (data?.error || t("othersSignOutFailed")));
    } finally {
      setBusy(false);
    }
  }

  async function exportData() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) { setMsg(t("exportFailed")); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "balisongtracker-export.json"; a.click();
      URL.revokeObjectURL(url);
      setMsg(t("exportReady"));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm(tDanger("confirmBody"))) return;
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      if (res.ok) { window.location.href = "/"; return; }
      const data = await res.json().catch(() => null);
      setMsg(data?.error || t("deleteFailed"));
    } finally {
      setBusy(false);
    }
  }

  const profileHref = profileHandle ? `/u/${encodeURIComponent(profileHandle)}` : "/account";

  return (
    <div className="space-y-6">
      {msg ? (
        <p className="rounded-lg border border-outline bg-surface-raised px-3 py-2 text-sm text-foreground" role="status" aria-live="polite">
          {msg}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("accountTitle")}</CardTitle>
          <CardDescription>{email || t("noEmail")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("accountNote")}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/account">{t("openProfile")}</Link></Button>
            <Button type="button" variant="outline" onClick={exportData} disabled={busy}>{busy ? tCommon("saving") : t("exportData")}</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("requestsTitle")}</CardTitle>
          <CardDescription>{t("requestsDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {requests.length === 0 ? <p className="text-sm text-muted-foreground">{t("noRequests")}</p> : (
            <ul className="divide-y divide-outline">
              {requests.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="capitalize">{r.kind} · {r.status}</span>
                  <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={requestExport} disabled={busy}>{t("requestExport")}</Button>
            <Button type="button" variant="outline" onClick={requestDelete} disabled={busy}>{t("requestDelete")}</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("publicProfileTitle")}</CardTitle>
          <CardDescription>{t("publicProfileDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href={profileHref} target="_blank" rel="noopener noreferrer">{t("previewProfile")}</Link></Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(new URL(profileHref, window.location.origin).toString());
                setMsg(t("linkCopied"));
              } catch {
                setMsg(t("linkFailed"));
              }
            }}
          >
            {t("copyLink")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("sessionsTitle")}</CardTitle>
          <CardDescription>{t("sessionsDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sessionsLoading ? <p className="text-sm text-muted-foreground">{t("loadingSessions")}</p> : sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noSessions")}</p>
          ) : (
            <ul className="divide-y divide-outline">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="truncate">{s.current ? t("currentDevice") : (s.user_agent || t("otherDevice"))}</span>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs text-muted-foreground">{s.last_sign_in_at ? new Date(s.last_sign_in_at).toLocaleString(locale === "vi" ? "vi-VN" : "en-US") : ""}</span>
                    {!s.current ? (
                      <button type="button" onClick={() => revokeSession(s.id)} disabled={busy} className="text-xs text-danger hover:underline">
                        {t("revoke")}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Button type="button" variant="outline" onClick={logoutOthers} disabled={busy}>{t("logoutOthers")}</Button>
        </CardContent>
      </Card>

      <Card className="border-danger/30">
        <CardHeader>
          <CardTitle className="text-danger">{tDanger("title")}</CardTitle>
          <CardDescription>{tDanger("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="destructive" onClick={deleteAccount} disabled={busy}>{tDanger("button")}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
