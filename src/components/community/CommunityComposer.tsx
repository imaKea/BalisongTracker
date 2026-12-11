"use client";

import { useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type Visibility = "public" | "followers" | "private";
type Category = "discussion" | "help" | "knowledge" | "announcement";

export function CommunityComposer() {
  const t = useTranslations("composer");
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [category, setCategory] = useState<Category>("discussion");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setError(null);
    try {
      const form = new FormData(); form.append("file", file);
      const res = await fetch("/api/community/upload", { method: "POST", body: form });
      const d = await res.json().catch(() => null);
      if (!res.ok) { setError(d?.error || t("uploadFailed")); return; }
      setImageUrl(d.url);
    } catch {
      setError(t("uploadFailed"));
    } finally { setUploading(false); }
  }

  async function submit(status: "published" | "draft") {
    if (!content.trim()) return;
    setBusy(true); setError(null); setMsg(null);
    try {
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), category, visibility, status, image_url: imageUrl }),
      });
      if (!res.ok) { setError(t("failed")); return; }
      setContent(""); setImageUrl(null);
      setMsg(status === "draft" ? t("draftSaved") : t("published"));
      router.refresh();
    } catch {
      setError(t("failed"));
    } finally { setBusy(false); }
  }

  return (
    <Card className="mb-6">
      <CardHeader><CardTitle className="text-base">{t("title")}</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault(); submit("published"); }} className="space-y-3">
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder={t("placeholder")} rows={4} maxLength={5000} />
          {imageUrl ? (
            <div className="relative inline-block">
              <img src={imageUrl} alt="" className="max-h-40 rounded-lg border border-outline" />
              <button type="button" onClick={() => setImageUrl(null)} className="absolute right-1 top-1 rounded bg-surface px-2 py-1 text-xs">{t("removeImage")}</button>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              {t("visibility")}
              <select value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className="rounded-lg border border-outline bg-surface px-2 py-1 text-sm">
                <option value="public">{t("public")}</option>
                <option value="followers">{t("followers")}</option>
                <option value="private">{t("private")}</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              {t("category")}
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="rounded-lg border border-outline bg-surface px-2 py-1 text-sm">
                <option value="discussion">{t("discussion")}</option>
                <option value="help">{t("help")}</option>
                <option value="knowledge">{t("knowledge")}</option>
                <option value="announcement">{t("announcement")}</option>
              </select>
            </label>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onFile} className="hidden" />
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? t("uploading") : t("addImage")}</Button>
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {msg ? <p className="text-sm text-steel">{msg}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || uploading || !content.trim()}>{busy ? t("posting") : t("button")}</Button>
            <Button type="button" variant="outline" disabled={busy || uploading || !content.trim()} onClick={() => submit("draft")}>{t("saveDraft")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
