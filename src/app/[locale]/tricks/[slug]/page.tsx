import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { parseVideoUrl, videoPlatformLabel, youtubeUrlFromParsed } from "@/lib/video";
import { VideoEmbed } from "@/components/tricks/VideoEmbed";
import { CollapsibleDescription } from "@/components/content/CollapsibleDescription";
import {
  TrickProgressSelector,
  type ProgressStatus,
} from "@/components/tricks/TrickProgressSelector";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, ArrowUpRight, ExternalLink } from "lucide-react";
import { TrickComments } from "@/components/tricks/TrickComments";
import { SaveResourceButton } from "@/components/ui/SaveResourceButton";

interface LinkedTrick {
  id: string;
  slug: string;
  name_en: string;
  name_vi: string;
  category: string;
}

interface RecommendedTrick extends LinkedTrick {
  sort_order: number;
}

export default async function TrickDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tricks");

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    notFound();
  }

  const { data: trick } = await supabase
    .from("tricks")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle();

  if (!trick) {
    notFound();
  }

  const { userId } = await getCurrentUserAndProfile();
  let initialStatus: ProgressStatus = "not_started";

  if (userId) {
    const { data: prog } = await supabase
      .from("user_trick_progress")
      .select("status")
      .eq("user_id", userId)
      .eq("trick_id", trick.id)
      .maybeSingle();

    if (prog?.status) {
      initialStatus = prog.status as ProgressStatus;
    }
  }

  const [prereqRes, relatedRes, recommendedRes] = await Promise.all([
    supabase
      .from("trick_prerequisites")
      .select("prerequisite:tricks!trick_prerequisites_prerequisite_id_fkey(id, slug, name_en, name_vi, category)")
      .eq("trick_id", trick.id),
    supabase
      .from("trick_related")
      .select("related:tricks!trick_related_related_id_fkey(id, slug, name_en, name_vi, category)")
      .eq("trick_id", trick.id),
    supabase
      .from("tricks")
      .select("id, slug, name_en, name_vi, category, sort_order")
      .eq("status", "published")
      .is("deleted_at", null)
      .eq("category", trick.category)
      .neq("id", trick.id)
      .order("sort_order", { ascending: true }),
  ]);

  const prerequisites = (prereqRes.data ?? [])
    .map((r) => (Array.isArray(r.prerequisite) ? r.prerequisite[0] : r.prerequisite))
    .filter(Boolean) as LinkedTrick[];

  const related = (relatedRes.data ?? [])
    .map((r) => (Array.isArray(r.related) ? r.related[0] : r.related))
    .filter(Boolean) as LinkedTrick[];

  const relatedIds = new Set(related.map((r) => r.id));
  const recommended = ((recommendedRes.data ?? []) as RecommendedTrick[])
    .filter((r) => r.id !== trick.id && !relatedIds.has(r.id))
    .sort(
      (a, b) =>
        Math.abs(a.sort_order - trick.sort_order) -
          Math.abs(b.sort_order - trick.sort_order) ||
        a.sort_order - b.sort_order
    )
    .slice(0, 6);

  const rawVideo =
    (trick.video_url as string | null) ||
    (trick.youtube_url as string | null) ||
    "";
  const parsedVideo = parseVideoUrl(rawVideo);
  // Back-compat: legacy rows may only have youtube_url with no video_platform.
  const videoUrl = parsedVideo?.url ?? (rawVideo || null);
  const videoPlatform =
    (trick.video_platform as string | null) || parsedVideo?.platform || null;
  const videoEmbedUrl =
    (trick.video_embed_url as string | null) || parsedVideo?.embedUrl || null;
  const videoThumb =
    parsedVideo?.thumbnailUrl ||
    (videoPlatform === "youtube"
      ? parseVideoUrl(youtubeUrlFromParsed(parsedVideo))?.thumbnailUrl ?? null
      : null) ||
    (trick.image_url as string | null) ||
    null;
  const title = locale === "vi" ? trick.name_vi : trick.name_en;
  const description = locale === "vi" ? trick.description_vi : trick.description_en;

  return (
    <div className="site-container max-w-4xl space-y-6 py-10 md:py-14">
      <Link
        href="/tricks"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-steel"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("backToLibrary")}
      </Link>

      <div className="space-y-3">
        <span className="eyebrow">{t("title")}</span>
        <Badge variant="secondary" className="uppercase">
          {t(`categories.${trick.category}`)}
        </Badge>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="display-page text-foreground">{title}</h1>
          {userId ? <SaveResourceButton resourceType="trick" resourceId={trick.id} /> : null}
        </div>
      </div>

      {/* Progress Tracker */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {t("progress.label")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TrickProgressSelector
            trickId={trick.id}
            initialStatus={initialStatus}
            isAuthenticated={Boolean(userId)}
          />
        </CardContent>
      </Card>

      {/* Image (if provided) */}
      {trick.image_url && (
        <div className="overflow-hidden rounded-xl border border-outline bg-surface-raised">
          <img
            src={trick.image_url}
            alt={title}
            loading="lazy"
            className="max-h-96 w-full object-contain mx-auto"
          />
        </div>
      )}

      {/* Video */}
      <Card>
        <CardContent className="p-4 pt-4 sm:p-6 sm:pt-6 space-y-3">
          {videoUrl ? (
            <VideoEmbed
              title={title}
              url={videoUrl}
              platform={(videoPlatform as import("@/lib/video").VideoPlatform | null) ?? null}
              embedUrl={videoEmbedUrl}
              thumbnailUrl={videoThumb}
              watchLabel={t("watchOn")}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              {t("noVideo")}
            </div>
          )}

          {videoUrl && (
            <p className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <span className="rounded-sm border border-outline px-1.5 py-0.5 font-mono uppercase tracking-wide text-[10px] text-steel">
                  {videoPlatform ? videoPlatformLabel(videoPlatform as import("@/lib/video").VideoPlatform) : "Video"}
                </span>
                <a
                  href={videoUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 hover:text-steel"
                >
                  {t("openSource")}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </p>
          )}

          {trick.video_credit_name && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <span>{t("videoCredit")}:</span>
              {trick.video_credit_url ? (
                <a
                  href={trick.video_credit_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 text-steel hover:underline"
                >
                  {trick.video_credit_name}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-foreground">{trick.video_credit_name}</span>
              )}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Description */}
      {description && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("description")}</CardTitle>
          </CardHeader>
          <CardContent>
            <CollapsibleDescription
              content={description}
              className="text-sm sm:text-base leading-relaxed text-muted-foreground"
            />
          </CardContent>
        </Card>
      )}

      {/* Prerequisites & Related */}
      {(prerequisites.length > 0 || related.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {prerequisites.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t("prerequisites")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {prerequisites.map((p) => (
                  <Link key={p.id} href={`/tricks/${p.slug}`}>
                    <Badge className="hover:bg-steel/20">
                      {locale === "vi" ? p.name_vi : p.name_en}
                    </Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          {related.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t("related")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {related.map((r) => (
                  <Link key={r.id} href={`/tricks/${r.slug}`}>
                    <Badge variant="secondary" className="hover:text-foreground">
                      {locale === "vi" ? r.name_vi : r.name_en}
                    </Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {recommended.length > 0 && (
        <section className="space-y-3 border-t border-outline pt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              {t("recommended")}
            </h2>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t("sameDifficulty")}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {recommended.map((r) => (
              <Link
                key={r.id}
                href={`/tricks/${r.slug}`}
                className="group flex items-center justify-between gap-3 rounded-lg border border-outline bg-card px-3.5 py-2.5 transition-colors hover:border-steel"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="h-7 w-0.5 shrink-0 rounded-full bg-steel/50 transition-colors group-hover:bg-steel" />
                  <span className="truncate text-sm font-medium">
                    {locale === "vi" ? r.name_vi : r.name_en}
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-steel" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <TrickComments trickId={trick.id} currentUserId={userId} />
    </div>
  );
}



