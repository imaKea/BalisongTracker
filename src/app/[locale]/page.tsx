import { setRequestLocale, getTranslations } from "next-intl/server";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { CSSProperties } from "react";
import Image from "next/image";
import {
  getImageSrc,
  isGoogleFormsImageUrl,
} from "@/lib/images/url";
import { Link } from "@/i18n/navigation";
import { extractYoutubeId } from "@/lib/youtube";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Clock3,
  Gavel,
  Languages,
  Layers,
  PlayCircle,
  ShieldCheck,
  Store,
  Video,
  Ban,
} from "lucide-react";
import { HeroFlipGraphic } from "@/components/home/HeroFlipGraphic";
import { ButterflyMark } from "@/components/shared/Butterfly";
import { RevealSection } from "@/components/motion/Reveal";
import type { BalisongSummary, TrickSummary } from "@/types/database";

const getCachedHomepageTricks = unstable_cache(
  async (): Promise<(TrickSummary & { youtube_url: string | null; video_url: string | null; image_url: string | null })[]> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return [];
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await supabase
      .from("tricks")
      .select("id, slug, name_en, name_vi, category, youtube_url, video_url, image_url, created_at")
      .eq("status", "published")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(6);
    return (data ?? []) as (TrickSummary & { youtube_url: string | null; video_url: string | null; image_url: string | null })[];
  },
  ["homepage-tricks"],
  { revalidate: 60, tags: ["homepage", "trick-catalog"] },
);

const getCachedHomepageBalisongs = unstable_cache(
  async (): Promise<(BalisongSummary & { primary_image_url: string | null })[]> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return [];
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await supabase
      .from("balisongs")
      .select(
        "id, slug, name, handle_type, is_clone, is_placeholder, official_store_url, brand:brands(name, slug), images:balisong_images(url, is_primary, sort_order)"
      )
      .eq("status", "published")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(4);
    const rows = (data ?? []) as Array<{
      id: string;
      slug: string;
      name: string;
      handle_type: string;
      is_clone: boolean;
      is_placeholder: boolean;
      official_store_url: string | null;
      brand: unknown;
      images: unknown;
    }>;
    return rows.map((row) => {
      const imgs = (Array.isArray(row.images) ? row.images : []) as Array<{
        url: string;
        is_primary: boolean;
        sort_order: number;
      }>;
      const sorted = [...imgs].sort((a, b) => {
        if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
        return a.sort_order - b.sort_order;
      });
      return {
        ...row,
        brand: Array.isArray(row.brand) ? row.brand[0] ?? null : row.brand,
        primary_image_url: sorted[0]?.url ?? null,
      };
    }) as (BalisongSummary & { primary_image_url: string | null })[];
  },
  ["homepage-balisongs"],
  { revalidate: 60, tags: ["homepage"] },
);

const getCachedHomepageListings = unstable_cache(
  async (): Promise<
    Array<{
      id: string;
      title: string;
      type: string;
      price: number | null;
      currency: string | null;
      is_clone: boolean;
      primary_image_url: string | null;
    }>
  > => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return [];
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await supabase
      .from("listings")
      .select("id, title, type, price, currency, is_clone, images:listing_images(url, sort_order)")
      .eq("status", "active")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(3);
    const rows = (data ?? []) as Array<{
      id: string;
      title: string;
      type: string;
      price: number | null;
      currency: string | null;
      is_clone: boolean;
      images: unknown;
    }>;
    return rows.map((r) => {
      const imgs = (Array.isArray(r.images) ? r.images : []) as Array<{
        url: string;
        sort_order: number;
      }>;
      const sorted = [...imgs].sort((a, b) => a.sort_order - b.sort_order);
      return {
        id: r.id,
        title: r.title,
        type: r.type,
        price: r.price,
        currency: r.currency,
        is_clone: r.is_clone,
        primary_image_url: sorted[0]?.url ?? null,
      };
    });
  },
  ["homepage-listings"],
  { revalidate: 60, tags: ["homepage"] },
);

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tTricks = await getTranslations("tricks");

  const [newestTricks, featuredBalisongs, newestListings] = await Promise.all([
    getCachedHomepageTricks(),
    getCachedHomepageBalisongs(),
    getCachedHomepageListings(),
  ]);

  const categories = [
    {
      key: "basic",
      name: t("categoryBasic"),
      desc: t("categoryBasicDesc"),
    },
    {
      key: "intermediate",
      name: t("categoryIntermediate"),
      desc: t("categoryIntermediateDesc"),
    },
    {
      key: "advanced",
      name: t("categoryAdvanced"),
      desc: t("categoryAdvancedDesc"),
    },
    {
      key: "tech",
      name: t("categoryTech"),
      desc: t("categoryTechDesc"),
    },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="blueprint-grid relative overflow-hidden border-b border-outline">
        <div className="site-container relative grid items-center gap-6 py-12 md:grid-cols-12 md:gap-10 md:py-24">
          <div className="flex flex-col items-start gap-6 md:col-span-7">
            <span
              className="rise inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-3.5 py-1.5 text-xs font-medium text-steel"
              style={{ "--rise-delay": "40ms" } as CSSProperties}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {t("heroBadge")}
            </span>
            <h1
              className="rise title-shimmer display-hero"
              style={{ "--rise-delay": "120ms" } as CSSProperties}
            >
              {t("heroTitle")}
            </h1>
            <p
              className="rise max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
              style={{ "--rise-delay": "200ms" } as CSSProperties}
            >
              {t("heroSubtitle")}
            </p>
            <div
              className="rise flex flex-wrap items-center gap-3 pt-1"
              style={{ "--rise-delay": "280ms" } as CSSProperties}
            >
              <Button asChild size="lg">
                <Link href="/tricks">
                  {t("ctaTricks")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/balisongs">
                  <ButterflyMark className="h-4 w-4" />
                  {t("ctaCatalog")}
                </Link>
              </Button>
              <Link
                href="/guide"
                className="inline-flex items-center gap-1 px-1 py-2 text-sm font-medium text-steel hover:underline"
              >
                <BookOpen className="h-4 w-4" />
                {t("ctaGuide")}
              </Link>
              <Link
                href="/landing"
                className="inline-flex items-center gap-1 px-1 py-2 text-sm font-medium text-muted-foreground hover:text-steel"
              >
                <ArrowUpRight className="h-4 w-4" />
                {t("showcaseCta")}
              </Link>
            </div>
          </div>

          <div
            className="rise flex items-center justify-center md:col-span-5"
            style={{ "--rise-delay": "260ms" } as CSSProperties}
          >
            <div className="float-slow flex w-full items-center justify-center">
              <HeroFlipGraphic className="mx-auto w-full max-w-[220px] sm:max-w-[260px] md:max-w-[360px]" />
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-outline bg-surface/60">
        <div className="site-container flex flex-wrap items-center justify-center gap-2.5 py-4 md:justify-start">
          <span className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface-raised px-3.5 py-1.5 text-xs text-foreground">
            <Ban className="h-4 w-4 text-steel" />
            {t("trustNoRankings")}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface-raised px-3.5 py-1.5 text-xs text-foreground">
            <ShieldCheck className="h-4 w-4 text-steel" />
            {t("trust18")}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface-raised px-3.5 py-1.5 text-xs text-foreground">
            <Languages className="h-4 w-4 text-success" />
            {t("trustBilingual")}
          </span>
        </div>
      </section>

      {/* Newest Tricks */}
      <RevealSection className="border-b border-outline">
        <div className="site-container py-14 md:py-24">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="eyebrow flex items-center gap-2">
                <Clock3 className="h-3.5 w-3.5" />
                {t("newestTricks")}
              </span>
              <h2 className="display-section text-foreground">{t("newestTricks")}</h2>
            </div>
            <Link
              href="/tricks"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-steel hover:underline"
            >
              {t("viewAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {newestTricks.length === 0 ? (
            <div className="shell-card px-6 py-10 text-center text-sm text-muted-foreground">
              {t("emptyTricks")}
            </div>
          ) : (
            <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {newestTricks.map((trick) => {
                const videoRef = (trick as { video_url?: string | null }).video_url || trick.youtube_url;
                const ytId = extractYoutubeId(videoRef);
                const thumbUrl =
                  trick.image_url ||
                  (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null);
                return (
                  <Link
                    key={trick.id}
                    href={`/tricks/${trick.slug}`}
                    className="group block h-full"
                  >
                    <article className="shell-card lift-card flex h-full flex-col overflow-hidden">
                      <div className="relative aspect-video w-full bg-surface-raised">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={locale === "vi" ? trick.name_vi : trick.name_en}
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted-foreground">
                            <Video className="h-7 w-7 text-steel" />
                          </div>
                        )}
                        {((trick as { video_url?: string | null }).video_url || trick.youtube_url) && (
                          <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-background/80 text-steel backdrop-blur">
                            <PlayCircle className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                        <h3 className="font-display text-lg font-semibold leading-snug text-foreground">
                          {locale === "vi" ? trick.name_vi : trick.name_en}
                        </h3>
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="secondary" className="capitalize">
                            {tTricks(`categories.${trick.category}`)}
                          </Badge>
                          <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-steel" />
                        </div>
                      </div>
                    </article>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </RevealSection>

      {/* Featured Balisongs */}
      <RevealSection className="border-b border-outline">
        <div className="site-container py-14 md:py-24">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="eyebrow flex items-center gap-2">
                <ButterflyMark className="h-3.5 w-3.5 text-steel" />
                {t("featuredBalisongs")}
              </span>
              <h2 className="display-section text-foreground">{t("featuredBalisongs")}</h2>
            </div>
            <Link
              href="/balisongs"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-steel hover:underline"
            >
              {t("viewAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {featuredBalisongs.length === 0 ? (
            <div className="shell-card px-6 py-10 text-center text-sm text-muted-foreground">
              {t("emptyBalisongs")}
            </div>
          ) : (
            <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featuredBalisongs.map((item) => (
                <div key={item.id} className="h-full">
                  <Link
                    href={`/balisongs/${item.slug}`}
                    className="group block h-full"
                  >
                    <article className="shell-card lift-card flex h-full flex-col overflow-hidden">
                      <div className="relative aspect-[4/3] w-full bg-surface-raised">
                        {item.primary_image_url ? (
                          <Image
                            src={getImageSrc(item.primary_image_url)}
                            alt={item.name}
                            fill
                            sizes="(max-width: 768px) 100vw, 25vw"
                            className="object-cover"
                            loading="lazy"
                            unoptimized={isGoogleFormsImageUrl(item.primary_image_url)}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted-foreground">
                            <Layers className="h-7 w-7 text-steel" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.is_clone && (
                              <Badge variant="danger">{t("cloneBadge")}</Badge>
                            )}
                            {item.is_placeholder && (
                              <Badge variant="warning">{t("placeholderBadge")}</Badge>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-semibold leading-snug text-foreground">
                            {item.name}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {item.brand?.name || "—"} ·{" "}
                            <span className="capitalize">{item.handle_type}</span>
                          </p>
                        </div>
                      </div>
                    </article>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </RevealSection>

      {/* Newest Marketplace Listings */}
      <RevealSection className="border-b border-outline">
        <div className="site-container py-14 md:py-24">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="eyebrow flex items-center gap-2">
                <Store className="h-3.5 w-3.5" />
                {t("newestListings")}
              </span>
              <h2 className="display-section text-foreground">{t("newestListings")}</h2>
            </div>
            <Link
              href="/marketplace"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-steel hover:underline"
            >
              {t("viewAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {newestListings.length === 0 ? (
            <div className="shell-card px-6 py-10 text-center text-sm text-muted-foreground">
              {t("emptyListings")}
            </div>
          ) : (
            <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {newestListings.map((l) => (
                <Link
                  key={l.id}
                  href={`/marketplace/${l.id}`}
                  className="group block h-full"
                >
                  <article className="shell-card lift-card flex h-full flex-col overflow-hidden">
                    <div className="relative aspect-[4/3] w-full bg-surface-raised">
                      {l.primary_image_url ? (
                        <Image
                          src={l.primary_image_url}
                          alt={l.title}
                          fill
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className="object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground">
                          <Store className="h-7 w-7 text-steel" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="uppercase">{l.type}</Badge>
                          {l.is_clone && (
                            <Badge variant="danger">{t("cloneBadge")}</Badge>
                          )}
                        </div>
                        <h3 className="line-clamp-1 font-display text-lg font-semibold text-foreground">
                          {l.title}
                        </h3>
                      </div>
                      <span className="mono-spec text-sm text-steel">
                        {l.price !== null
                          ? `${l.price} ${l.currency || "USD"}`
                          : l.type}
                      </span>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          )}
        </div>
      </RevealSection>

      {/* Category explainer */}
      <RevealSection className="border-b border-outline">
        <div className="site-container py-14 md:py-24">
          <h2 className="display-section mb-8 text-foreground">{t("trickCategories")}</h2>
          <div className="scroll-fade grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat, index) => (
              <div key={cat.key} className="h-full">
                <Link
                  href="/tricks"
                  className="shell-card lift-card group flex h-full flex-col justify-between gap-6 p-6"
                >
                  <div className="space-y-3">
                    <span className="mono-spec text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      0{index + 1}
                    </span>
                    <h3 className="font-display text-xl font-semibold text-foreground">
                      {cat.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {cat.desc}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-steel">
                    {t("browseCategory", { category: cat.name })}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* Safety band */}
      <section className="bg-surface-raised/60">
        <div className="site-container flex flex-col items-start justify-between gap-4 py-8 md:flex-row md:items-center">
          <div className="flex max-w-2xl items-start gap-3">
            <Gavel className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("safetyNotice")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/legal/local-laws"
              className="text-sm font-medium text-steel hover:underline"
            >
              {t("safetyLaws")}
            </Link>
            <Link
              href="/legal/disclaimer"
              className="text-sm font-medium text-steel hover:underline"
            >
              {t("safetyDisclaimer")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
