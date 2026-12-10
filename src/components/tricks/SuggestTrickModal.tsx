"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, X } from "lucide-react";
import type { TrickCategoryKey } from "@/types/database";

export function SuggestTrickModal({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const t = useTranslations("tricks");
  const [open, setOpen] = useState(false);
  const [nameEn, setNameEn] = useState("");
  const [nameVi, setNameVi] = useState("");
  const [category, setCategory] = useState<TrickCategoryKey>("basic");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [descriptionVi, setDescriptionVi] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoCreditName, setVideoCreditName] = useState("");
  const [videoCreditUrl, setVideoCreditUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<"idle" | "success" | "error">("idle");

  if (!isAuthenticated) {
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFeedback("idle");

    try {
      const res = await fetch("/api/tricks/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameEn,
          nameVi,
          category,
          descriptionEn,
          descriptionVi,
          youtubeUrl: videoUrl,
          videoUrl,
          videoCreditName,
          videoCreditUrl,
        }),
      });
      if (res.ok) {
        setFeedback("success");
        setNameEn("");
        setNameVi("");
        setDescriptionEn("");
        setDescriptionVi("");
        setVideoUrl("");
        setVideoCreditName("");
        setVideoCreditUrl("");
      } else {
        setFeedback("error");
      }
    } catch {
      setFeedback("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          {t("suggestButton")}
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-outline bg-card p-6 shadow-[0_24px_80px_rgba(0,0,0,0.4)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-display text-lg font-semibold">
                {t("suggest.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("suggest.subtitle")}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {feedback === "success" && (
              <div className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                {t("suggest.success")}
              </div>
            )}
            {feedback === "error" && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
                {t("suggest.error")}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sug-name-en">{t("suggest.nameEn")}</Label>
                <Input
                  id="sug-name-en"
                  required
                  minLength={2}
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sug-name-vi">{t("suggest.nameVi")}</Label>
                <Input
                  id="sug-name-vi"
                  required
                  minLength={2}
                  value={nameVi}
                  onChange={(e) => setNameVi(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sug-cat">{t("suggest.category")}</Label>
              <select
                id="sug-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as TrickCategoryKey)}
                className="select-field"
              >
                <option value="basic">Basic</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="tech">Tech</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sug-desc-en">{t("suggest.descriptionEn")}</Label>
              <Textarea
                id="sug-desc-en"
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sug-desc-vi">{t("suggest.descriptionVi")}</Label>
              <Textarea
                id="sug-desc-vi"
                rows={3}
                value={descriptionVi}
                onChange={(e) => setDescriptionVi(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sug-yt">{t("suggest.youtubeUrl")}</Label>
              <Input
                id="sug-yt"
                placeholder="https://youtube.com/... | instagram.com/reel/... | tiktok.com/... | facebook.com/... | x.com/..."
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sug-credit-name">
                  {t("suggest.creditName")}
                </Label>
                <Input
                  id="sug-credit-name"
                  value={videoCreditName}
                  onChange={(e) => setVideoCreditName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sug-credit-url">{t("suggest.creditUrl")}</Label>
                <Input
                  id="sug-credit-url"
                  placeholder="https://..."
                  value={videoCreditUrl}
                  onChange={(e) => setVideoCreditUrl(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? t("suggest.submitting") : t("suggest.submit")}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
