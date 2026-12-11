"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { COUNTRIES } from "@/lib/countries";
import { countryCodeToFlag } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ExternalLink, Trash2, Upload } from "lucide-react";
import { compressImageToWebP } from "@/lib/images/compress";
import { BbcodeRenderer } from "@/components/shared/BbcodeRenderer";
import { CollectionTab } from "@/components/account/CollectionTab";
import type { CatalogOption, CollectionItemRow } from "@/components/account/CollectionTab";
import type { Profile, TrickCategoryKey } from "@/types/database";

export interface CategoryProgressItem {
  key: TrickCategoryKey;
  nameEn: string;
  nameVi: string;
  total: number;
  done: number;
}

export function AccountClient({
  profile,
  categoryProgress,
  collectionItems,
  catalogOptions,
}: {
  profile: Profile;
  categoryProgress: CategoryProgressItem[];
  collectionItems: CollectionItemRow[];
  catalogOptions: CatalogOption[];
}) {
  const t = useTranslations("account");
  const tCommon = useTranslations("common");
  const tCollection = useTranslations("collection");
  const locale = useLocale();
  const router = useRouter();

  const [tab, setTab] = useState<"profile" | "progress" | "collection" | "password">("profile");
  const [displayName, setDisplayName] = useState(profile.display_name || "");
  const [countryCode, setCountryCode] = useState(profile.country_code || "VN");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "vi">(profile.preferred_language || "en");
  const [bio, setBio] = useState(profile.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || "");
  const [previewBbcode, setPreviewBbcode] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showCollection, setShowCollection] = useState(profile.show_collection);
  const [showTrickProgress, setShowTrickProgress] = useState(profile.show_trick_progress);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPasswordBusy(true);
    setPasswordMsg(null);
    try {
      const res = await fetch("/api/auth/password/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setPasswordMsg(t("passwordForm.saved"));
      } else {
        setPasswordMsg(
          t(`passwordForm.${data?.error || "generic"}` as Parameters<typeof t>[0])
        );
      }
    } catch {
      setPasswordMsg(t("passwordForm.generic"));
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          countryCode,
          preferredLanguage,
          bio,
          showCollection,
          showTrickProgress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error === "nameTaken" ? t("profileForm.nameTaken") : "Failed to save");
      } else {
        setSavedMsg(t("profileForm.saved"));
        router.refresh();
      }
    } catch {
      setErrorMsg("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      if (res.ok) {
        setDeletePassword("");
        router.refresh();
        router.push("/");
        return;
      }
      const data = await res.json().catch(() => null);
      setErrorMsg(
        data?.error === "currentPasswordIncorrect"
          ? t("dangerZone.incorrectPassword")
          : data?.error === "rateLimited"
            ? t("dangerZone.rateLimited")
            : t("dangerZone.deleteFailed"),
      );
    } catch {
      setErrorMsg(t("dangerZone.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  }

  function tabClass(isActive: boolean) {
    const base =
      "min-h-11 rounded-full px-4 py-2 text-sm font-medium cursor-pointer transition-colors duration-150";
    if (isActive) {
      return base + " bg-primary text-on-primary";
    }
    return base + " text-muted-foreground hover:bg-surface-raised hover:text-foreground";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="display-page text-foreground">{t("title")}</h1>
        </div>
        {profile.display_name ? (
          <Button asChild variant="outline" size="sm">
            <Link href={"/u/" + encodeURIComponent(profile.display_name)}>
              {t("viewPublicProfile")}
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="segmented flex gap-1 overflow-x-auto">
        <button type="button" onClick={() => setTab("profile")} className={tabClass(tab === "profile")}>
          {t("tabs.profile")}
        </button>
        <button type="button" onClick={() => setTab("progress")} className={tabClass(tab === "progress")}>
          {t("tabs.progress")}
        </button>
        <button type="button" onClick={() => setTab("collection")} className={tabClass(tab === "collection")}>
          {tCollection("title")}
        </button>
        <button type="button" onClick={() => setTab("password")} className={tabClass(tab === "password")}>
          {t("tabs.password")}
        </button>
      </div>

      {tab === "password" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("passwordForm.title")}</CardTitle>
            <CardDescription>{t("passwordForm.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordChange} className="max-w-md space-y-4">
              <div className="space-y-1">
                <Label>{t("passwordForm.current")}</Label>
                <Input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("passwordForm.next")}</Label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              {passwordMsg && <p className="text-sm text-danger">{passwordMsg}</p>}
              <Button type="submit" size="sm" disabled={passwordBusy}>
                {passwordBusy ? tCommon("saving") : t("passwordForm.submit")}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : tab === "collection" ? (
        <CollectionTab items={collectionItems} catalogOptions={catalogOptions} />
      ) : tab === "profile" ? (
        <div className="space-y-6">
          <Card>
            <CardContent className="p-6 pt-6">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-outline bg-surface-raised">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName || "Avatar"} className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-display text-lg font-bold text-steel">{(displayName || "U")[0].toUpperCase()}</span>
                    )}
                  </div>
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface-raised px-4 text-xs font-medium transition-colors hover:border-steel">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingAvatar ? "Uploading..." : "Upload Avatar"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingAvatar}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingAvatar(true);
                        try {
                          const webp = await compressImageToWebP(file, { maxDimension: 512, maxBytes: 150 * 1024 });
                          const fd = new FormData();
                          fd.append("file", webp);
                          const res = await fetch("/api/account/avatar", { method: "POST", body: fd });
                          const data = await res.json();
                          if (res.ok && data.avatarUrl) {
                            setAvatarUrl(data.avatarUrl);
                            router.refresh();
                          }
                        } finally {
                          setUploadingAvatar(false);
                        }
                      }}
                    />
                  </label>
                </div>
                {savedMsg ? (
                  <div className="rounded-lg border border-success/30 bg-success/10 px-3.5 py-2 text-sm text-success">{savedMsg}</div>
                ) : null}
                {errorMsg ? (
                  <div className="rounded-lg border border-danger/40 bg-danger/10 px-3.5 py-2 text-sm text-danger">{errorMsg}</div>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="acc-name">{t("profileForm.displayName")}</Label>
                    <Input
                      id="acc-name"
                      required
                      minLength={3}
                      maxLength={24}
                      pattern="[a-zA-Z0-9_\-]{3,24}"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="acc-country">{t("profileForm.country")}</Label>
                    <select
                      id="acc-country"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="select-field"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {countryCodeToFlag(c.code)} {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="acc-lang">{t("profileForm.language")}</Label>
                    <select
                      id="acc-lang"
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value as "en" | "vi")}
                      className="select-field"
                    >
                      <option value="en">English</option>
                      <option value="vi">Tiếng Việt</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="acc-bio">{t("profileForm.bio")} (BBCode supported)</Label>
                    <button
                      type="button"
                      onClick={() => setPreviewBbcode((v) => !v)}
                      className="cursor-pointer text-xs font-medium text-steel hover:underline"
                    >
                      {previewBbcode ? "Edit" : "Preview BBCode"}
                    </button>
                  </div>
                  {previewBbcode ? (
                    <div className="min-h-[100px] rounded-xl border border-outline bg-surface-raised p-3">
                      <BbcodeRenderer content={bio} />
                    </div>
                  ) : (
                    <Textarea
                      id="acc-bio"
                      maxLength={3000}
                      rows={5}
                      placeholder="[b]Hello![/b] [color=#db2777]Flipping since 2024[/color] [url=https://youtube.com]My Channel[/url]"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-3 text-sm cursor-pointer">
                    <Checkbox checked={showTrickProgress} onCheckedChange={(v) => setShowTrickProgress(v === true)} />
                    <span>{t("profileForm.showProgress")}</span>
                  </label>
                  <label className="flex items-center gap-3 text-sm cursor-pointer">
                    <Checkbox checked={showCollection} onCheckedChange={(v) => setShowCollection(v === true)} />
                    <span>{t("profileForm.showCollection")}</span>
                  </label>
                </div>

                <Button type="submit" disabled={saving}>
                  {saving ? tCommon("saving") : tCommon("save")}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-danger/30">
            <CardHeader>
              <CardTitle className="text-danger">{t("dangerZone.title")}</CardTitle>
              <CardDescription>{t("dangerZone.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                {t("dangerZone.button")}
              </Button>
            </CardContent>
          </Card>

          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title={t("dangerZone.confirmTitle")}
            description={t("dangerZone.confirmBody")}
            confirmLabel={t("dangerZone.button")}
            cancelLabel={tCommon("cancel")}
            destructive
            loading={deleting}
            confirmDisabled={!deletePassword}
            onConfirm={handleDeleteAccount}
          >
            <div className="mt-4 space-y-2">
              <Label htmlFor="delete-password">{t("dangerZone.passwordLabel")}</Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </div>
          </ConfirmDialog>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t("progressSummary.title")}</CardTitle>
            <CardDescription>{t("progressSummary.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {categoryProgress.map((cat) => {
              const pct = cat.total > 0 ? Math.round((cat.done / cat.total) * 100) : 0;
              return (
                <div key={cat.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{locale === "vi" ? cat.nameVi : cat.nameEn}</span>
                    <span className="text-muted-foreground">
                      {t("progressSummary.count", { done: cat.done, total: cat.total })}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-raised">
                    <div className="h-full rounded-full bg-steel transition-all" style={{ width: pct + "%" }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
