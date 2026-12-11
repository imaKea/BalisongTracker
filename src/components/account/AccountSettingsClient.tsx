"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
  const [deletePassword, setDeletePassword] = useState("");
  const [requests, setRequests] = useState<AccountRequest[]>([]);

  async function loadRequests() {
    const res = await fetch("/api/account/requests", { cache: "no-store" });
    const d = await res.json().catch(() => null);
    if (res.ok && Array.isArray(d?.requests)) setRequests(d.requests);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/account/requests", { cache: "no-store" });
      const r = await res.json().catch(() => null);
      if (cancelled) return;
      if (res.ok && Array.isArray(r?.requests)) setRequests(r.requests);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, []);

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
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      if (res.ok) { window.location.href = "/"; return; }
      const data = await res.json().catch(() => null);
      setMsg(
        data?.error === "currentPasswordIncorrect"
          ? tDanger("incorrectPassword")
          : data?.error === "rateLimited"
            ? tDanger("rateLimited")
            : tDanger("deleteFailed"),
      );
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
        <CardContent>
          <Button type="button" variant="outline" onClick={logoutOthers} disabled={busy}>{t("logoutOthers")}</Button>
        </CardContent>
      </Card>

      <Card className="border-danger/30">
        <CardHeader>
          <CardTitle className="text-danger">{tDanger("title")}</CardTitle>
          <CardDescription>{tDanger("description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="settings-delete-password">{tDanger("passwordLabel")}</Label>
            <Input
              id="settings-delete-password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </div>
          <Button type="button" variant="destructive" onClick={deleteAccount} disabled={busy || !deletePassword}>{tDanger("button")}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
