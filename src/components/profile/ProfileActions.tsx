"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function ProfileActions({ profileName }: { profileName: string }) {
  const t = useTranslations("profileActions");
  const [msg, setMsg] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMsg(t("copied"));
    } catch {
      setMsg(t("failed"));
    }
  }

  async function share() {
    if (!navigator.share) { await copy(); return; }
    try { await navigator.share({ title: profileName, url: window.location.href }); } catch {}
  }

  return (
    <div className="flex items-center gap-2">
      <Button type="button" size="sm" variant="outline" onClick={copy}>{t("copy")}</Button>
      <Button type="button" size="sm" variant="ghost" onClick={share}>{t("share")}</Button>
      {msg ? <span className="text-xs text-steel">{msg}</span> : null}
    </div>
  );
}
