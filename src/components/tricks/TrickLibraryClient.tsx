"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SuggestTrickModal } from "@/components/tricks/SuggestTrickModal";
import type { ProgressStatus } from "@/components/tricks/TrickProgressSelector";
import {
  LayoutGrid,
  List,
  Search,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { extractYoutubeId } from "@/lib/youtube";
import type { TrickCategoryKey } from "@/types/database";

export interface TrickCategoryInfo {
  key: TrickCategoryKey;
  name_en: string;
  name_vi: string;
  description_en: string;
  description_vi: string;
  sort_order: number;
}

export interface TrickListItem {
  id: string;
  slug: string;
  name_en: string;
  name_vi: string;
  category: TrickCategoryKey;
  youtube_url: string | null;
  video_url?: string | null;
  video_platform?: string | null;
  image_url: string | null;
  sort_order: number;
}

const PROGRESS_BADGE_VARIANT: Record<
  ProgressStatus,
  "secondary" | "warning" | "info" | "success" | "default"
> = {
  not_started: "secondary",
  want_to_learn: "warning",
  practicing: "info",
  landed: "success",
  mastered: "default",
};

export function TrickLibraryClient({
  categories,
  tricks,
  progressMap,
  isAuthenticated,
}: {
  categories: TrickCategoryInfo[];
  tricks: TrickListItem[];
  progressMap: Record<string, ProgressStatus>;
  isAuthenticated: boolean;
}) {
  const t = useTranslations("tricks");
  const locale = useLocale();
  const [selectedCategory, setSelectedCategory] = useState<
    TrickCategoryKey | "all"
  >("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");

  const activeCategoryObj = categories.find((c) => c.key === selectedCategory);
  const categoryName = (key: string) => {
    const cat = categories.find((c) => c.key === key);
    return cat ? (locale === "vi" ? cat.name_vi : cat.name_en) : key;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tricks.filter((tr) => {
      if (selectedCategory !== "all" && tr.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        tr.name_en.toLowerCase().includes(q) ||
        tr.name_vi.toLowerCase().includes(q)
      );
    });
  }, [tricks, selectedCategory, search]);

  return (
    <div className="space-y-8">
      {/* Header + Suggest CTA */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <span className="eyebrow">01 — {t("title")}</span>
          <h1 className="display-page text-foreground">{t("title")}</h1>
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </div>
        <SuggestTrickModal isAuthenticated={isAuthenticated} />
      </div>

      {/* Toolbar */}
      <div className="shell-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Category filter"
            className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-outline bg-surface-raised p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === "all"}
              onClick={() => setSelectedCategory("all")}
              className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-full px-3 py-1.5 text-xs font-medium sm:min-h-8 transition-colors duration-150 ${
                selectedCategory === "all"
                  ? "bg-primary text-on-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("allCategories")}
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.key)}
                  className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-full px-3 py-1.5 text-xs font-medium sm:min-h-8 transition-colors duration-150 ${
                    active
                      ? "bg-primary text-on-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {locale === "vi" ? cat.name_vi : cat.name_en}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center gap-0.5 rounded-full border border-outline bg-surface-raised p-1"
          >
            <button
              type="button"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium sm:min-h-8 transition-colors duration-150 ${
                view === "grid"
                  ? "bg-surface text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("gridView")}</span>
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium sm:min-h-8 transition-colors duration-150 ${
                view === "list"
                  ? "bg-surface text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("listView")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category definition banner */}
      {activeCategoryObj && (
        <div className="rounded-xl border border-steel/30 bg-primary/10 px-4 py-3.5 text-sm text-muted-foreground">
          <span className="font-display font-semibold text-foreground">
            {locale === "vi"
              ? activeCategoryObj.name_vi
              : activeCategoryObj.name_en}
            :{" "}
          </span>
          {locale === "vi"
            ? activeCategoryObj.description_vi
            : activeCategoryObj.description_en}
        </div>
      )}

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="shell-card px-6 py-14 text-center text-sm text-muted-foreground">
          {t("emptyFilter")}
        </div>
      ) : view === "grid" ? (
        <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((trick) => {
            const name = locale === "vi" ? trick.name_vi : trick.name_en;
            const prog = progressMap[trick.id];
            const videoRef = trick.video_url || trick.youtube_url;
            const ytId = extractYoutubeId(videoRef);
            const thumbUrl =
              trick.image_url ||
              (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null);
            return (
              <Link key={trick.id} href={`/tricks/${trick.slug}`} className="group block h-full">
                <article className="shell-card lift-card flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-video w-full bg-surface-raised">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={name}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Sparkles className="h-7 w-7 text-steel" />
                      </div>
                    )}
                    {(trick.video_url || trick.youtube_url) && (
                      <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-background/80 text-steel backdrop-blur">
                        <PlayCircle className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <h2 className="font-display text-lg font-semibold leading-snug text-foreground">
                      {name}
                    </h2>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="secondary" className="capitalize">
                        {categoryName(trick.category)}
                      </Badge>
                      {prog && (
                        <Badge variant={PROGRESS_BADGE_VARIANT[prog]}>
                          {t(`progress.${prog}`)}
                        </Badge>
                      )}
                    </div>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="shell-card divide-y divide-outline overflow-hidden">
          {filtered.map((trick) => {
            const name = locale === "vi" ? trick.name_vi : trick.name_en;
            const prog = progressMap[trick.id];
            return (
              <Link
                key={trick.id}
                href={`/tricks/${trick.slug}`}
                className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[var(--hover-wash)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Badge variant="secondary" className="shrink-0 capitalize">
                    {categoryName(trick.category)}
                  </Badge>
                  <span className="truncate font-display text-[0.9375rem] font-semibold">
                    {name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {(trick.video_url || trick.youtube_url) && (
                    <PlayCircle className="h-4 w-4 text-steel" />
                  )}
                  {prog && (
                    <Badge variant={PROGRESS_BADGE_VARIANT[prog]}>
                      {t(`progress.${prog}`)}
                    </Badge>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
