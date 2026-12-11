"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

export type PrivacyProfile = {
  display_name: string | null;
  country_code: string | null;
  preferred_language: string | null;
  bio: string | null;
  username: string | null;
  show_bio: boolean | null;
  show_country: boolean | null;
  show_activity: boolean | null;
  show_collection: boolean | null;
  show_trick_progress: boolean | null;
  show_followers: boolean | null;
  show_following: boolean | null;
  show_social_links: boolean | null;
  save_search_history: boolean | null;
};

type Props = {
  profile: Partial<PrivacyProfile>;
};

export function PrivacySettingsClient({ profile }: Props) {
  const t = useTranslations("account.privacy");
  const tCommon = useTranslations("common");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    showBio: profile.show_bio ?? true,
    showCountry: profile.show_country ?? true,
    showActivity: profile.show_activity ?? false,
    showCollection: profile.show_collection ?? true,
    showTrickProgress: profile.show_trick_progress ?? true,
    showFollowers: profile.show_followers ?? true,
    showFollowing: profile.show_following ?? true,
    showSocialLinks: profile.show_social_links ?? true,
    saveSearchHistory: profile.save_search_history ?? true,
  });

  async function save() {
    setSaving(true); setMsg(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profile.display_name,
          countryCode: profile.country_code || "VN",
          preferredLanguage: profile.preferred_language || "en",
          bio: profile.bio || "",
          showCollection: form.showCollection,
          showTrickProgress: form.showTrickProgress,
          username: profile.username || "",
          showBio: form.showBio,
          showCountry: form.showCountry,
          showActivity: form.showActivity,
          showFollowers: form.showFollowers,
          showFollowing: form.showFollowing,
          showSocialLinks: form.showSocialLinks,
          saveSearchHistory: form.saveSearchHistory,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        try { localStorage.setItem("bt-save-search", form.saveSearchHistory ? "true" : "false"); if (!form.saveSearchHistory) localStorage.removeItem("bt-recent-searches"); } catch {}
      }
      setMsg(res.ok ? t("saved") : (data?.error || t("failed")));
    } finally {
      setSaving(false);
    }
  }

  const row = (key: keyof typeof form, label: string) => (
    <label className="flex items-center gap-3 text-sm cursor-pointer">
      <Checkbox checked={form[key]} onCheckedChange={(v) => setForm((p) => ({ ...p, [key]: v === true }))} />
      <span>{label}</span>
    </label>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("cardTitle")}</CardTitle>
        <CardDescription>{t("cardDesc")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {row("showBio", t("showBio"))}
        {row("showCountry", t("showCountry"))}
        {row("showActivity", t("showActivity"))}
        {row("showCollection", t("showCollection"))}
        {row("showTrickProgress", t("showTrickProgress"))}
        {row("showFollowers", t("showFollowers"))}
        {row("showFollowing", t("showFollowing"))}
        {row("showSocialLinks", t("showSocialLinks"))}
        {row("saveSearchHistory", t("saveSearchHistory"))}
        {msg ? <p className="text-sm text-steel">{msg}</p> : null}
        <Button onClick={save} disabled={saving}>{saving ? tCommon("saving") : tCommon("save")}</Button>
      </CardContent>
    </Card>
  );
}

