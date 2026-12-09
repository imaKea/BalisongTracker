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
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  Gauge,
  Languages,
  Layers,
  Repeat2,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroFlipGraphic } from "@/components/home/HeroFlipGraphic";
import { ButterflyMark } from "@/components/shared/Butterfly";

type FeaturedBalisong = {
  id: string;
  slug: string;
  name: string;
  handle_type: string;
  is_clone: boolean;
  is_placeholder: boolean;
  brand_name: string | null;
  image_url: string | null;
};

type LandingData = {
  counts: { tricks: number; balisongs: number; listings: number };
  featured: FeaturedBalisong[];
};

const getLandingData = unstable_cache(
  async (): Promise<LandingData> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      return { counts: { tricks: 0, balisongs: 0, listings: 0 }, featured: [] };
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [trickCount, balisongCount, listingCount, featuredRes] =
      await Promise.all([
        supabase
          .from("tricks")
          .select("*", { count: "exact", head: true })
          .eq("status", "published")
          .is("deleted_at", null),
        supabase
          .from("balisongs")
          .select("*", { count: "exact", head: true })
          .eq("status", "published")
          .is("deleted_at", null),
        supabase
          .from("listings")
          .select("*", { count: "exact", head: true })
          .eq("status", "active")
          .is("deleted_at", null),
        supabase
          .from("balisongs")
          .select(
            "id, slug, name, handle_type, is_clone, is_placeholder, brand:brands(name), images:balisong_images(url, is_primary, sort_order)",
          )
          .eq("status", "published")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

    const rows = (featuredRes.data ?? []) as Array<{
      id: string;
      slug: string;
      name: string;
      handle_type: string;
      is_clone: boolean;
      is_placeholder: boolean;
      brand: unknown;
      images: unknown;
    }>;

    const featured = rows.map((row) => {
      const brand = Array.isArray(row.brand) ? row.brand[0] ?? null : row.brand;
      const images = (Array.isArray(row.images) ? row.images : []) as Array<{
        url: string;
        is_primary: boolean;
        sort_order: number;
      }>;
      const sorted = [...images].sort((a, b) => {
        if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
        return a.sort_order - b.sort_order;
      });
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        handle_type: row.handle_type,
        is_clone: row.is_clone,
        is_placeholder: row.is_placeholder,
        brand_name: (brand as { name?: string } | null)?.name ?? null,
        image_url: sorted[0]?.url ?? null,
      };
    });

    return {
      counts: {
        tricks: trickCount.count ?? 0,
        balisongs: balisongCount.count ?? 0,
        listings: listingCount.count ?? 0,
      },
      featured,
    };
  },
  ["landing-data"],
  { revalidate: 60, tags: ["homepage", "trick-catalog"] },
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  return { title: t("metaTitle") };
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("landing");
  const tHome = await getTranslations("home");
  const { counts, featured } = await getLandingData();

  const numberFormat = new Intl.NumberFormat(locale);
  const stats = [
    { label: t("statTricks"), value: counts.tricks },
    { label: t("statBalisongs"), value: counts.balisongs },
    { label: t("statListings"), value: counts.listings },
    { label: t("statSteps"), value: 4 },
  ];

  const features = [
    {
      icon: Sparkles,
      title: t("featureTrackerTitle"),
      desc: t("featureTrackerDesc"),
    },
    {
      icon: Layers,
      title: t("featureCatalogTitle"),
      desc: t("featureCatalogDesc"),
    },
    {
      icon: Store,
      title: t("featureMarketTitle"),
      desc: t("featureMarketDesc"),
    },
    {
      icon: ShieldCheck,
      title: t("featureSafetyTitle"),
      desc: t("featureSafetyDesc"),
    },
    {
      icon: Languages,
      title: t("featureBilingualTitle"),
      desc: t("featureBilingualDesc"),
    },
    {
      icon: BookOpen,
      title: t("featureGuideTitle"),
      desc: t("featureGuideDesc"),
    },
  ];

  const steps = [
    { icon: Compass, title: t("step1Title"), desc: t("step1Desc") },
    { icon: Gauge, title: t("step2Title"), desc: t("step2Desc") },
    { icon: Repeat2, title: t("step3Title"), desc: t("step3Desc") },
  ];

  const categories = [
    {
      key: "basic",
      name: tHome("categoryBasic"),
      desc: tHome("categoryBasicDesc"),
    },
    {
      key: "intermediate",
      name: tHome("categoryIntermediate"),
      desc: tHome("categoryIntermediateDesc"),
    },
    {
      key: "advanced",
      name: tHome("categoryAdvanced"),
      desc: tHome("categoryAdvancedDesc"),
    },
    {
      key: "tech",
      name: tHome("categoryTech"),
      desc: tHome("categoryTechDesc"),
    },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-outline">
        <div className="site-container relative grid items-center gap-12 py-16 md:grid-cols-12 md:gap-10 md:py-28">
          <div className="md:col-span-7">
            <span className="rise inline-flex items-center gap-2 rounded-full border border-outline bg-surface/80 px-3.5 py-1.5 text-xs font-medium text-steel backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {t("eyebrow")}
            </span>
            <h1
              className="rise title-shimmer display-hero mt-6 max-w-[17ch]"
              style={{ "--rise-delay": "90ms" } as CSSProperties}
            >
              {t("heroTitle")}
            </h1>
            <p
              className="rise mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
              style={{ "--rise-delay": "170ms" } as CSSProperties}
            >
              {t("heroLead")}
            </p>
            <div
              className="rise mt-8 flex flex-wrap items-center gap-3"
              style={{ "--rise-delay": "250ms" } as CSSProperties}
            >
              <Button asChild size="lg">
                <Link href="/tricks">
                  {t("ctaPrimary")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/balisongs">
                  <ButterflyMark className="h-4 w-4" />
                  {t("ctaCatalog")}
                </Link>
              </Button>
            </div>
            <Link
              href="/guide"
              className="rise mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-steel hover:underline"
              style={{ "--rise-delay": "320ms" } as CSSProperties}
            >
              <BookOpen className="h-4 w-4" />
              {t("ctaGuide")}
            </Link>
          </div>

          <div className="md:col-span-5">
            <div className="float-slow flex w-full items-center justify-center">
              <HeroFlipGraphic className="w-[76%] text-steel" />
            </div>
          </div>
        </div>

        <div className="site-container relative pb-12 md:pb-16">
          <dl className="scroll-fade grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="shell-card flex flex-col gap-1 px-5 py-4"
              >
                <dt className="text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {stat.label}
                </dt>
                <dd className="mono-spec text-2xl font-semibold text-foreground md:text-3xl">
                  {numberFormat.format(stat.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Feature bento */}
      <section className="border-b border-outline">
        <div className="site-container py-16 md:py-24">
          <div className="max-w-2xl">
            <span className="eyebrow">{t("eyebrow")}</span>
            <h2 className="display-page mt-3 text-foreground">
              {t("featuresTitle")}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("featuresLead")}
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, desc }, index) => (
              <div key={title} className="h-full">
                <article className="shell-card lift-card flex h-full flex-col gap-4 p-6">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-outline bg-surface-raised text-steel">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="font-display text-xl font-semibold text-foreground">
                    {title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {desc}
                  </p>
                  <span className="mono-spec mt-auto pt-2 text-[0.6875rem] uppercase tracking-[0.16em] text-muted-foreground/70">
                    0{index + 1}
                  </span>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured deck */}
      <section className="relative overflow-hidden border-b border-outline bg-surface/40">
        <div className="site-container py-16 md:py-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <span className="eyebrow flex items-center gap-2">
                <Layers className="h-3.5 w-3.5" />
                {t("statBalisongs")}
              </span>
              <h2 className="display-section text-foreground">
                {t("deckTitle")}
              </h2>
              <p className="text-sm text-muted-foreground">{t("deckLead")}</p>
            </div>
            <Link
              href="/balisongs"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-steel hover:underline"
            >
              {t("deckCta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {featured.length === 0 ? (
            <div className="shell-card px-6 py-10 text-center text-sm text-muted-foreground">
              {t("deckEmpty")}
            </div>
          ) : (
            <div
              className={`-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${
                featured.length >= 5
                  ? "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
                  : featured.length >= 3
                    ? "sm:grid-cols-2 lg:grid-cols-3"
                    : "mx-auto max-w-3xl sm:grid-cols-2"
              }`}
            >
              {featured.map((item) => (
                <Link
                  key={item.id}
                  href={`/balisongs/${item.slug}`}
                  className="group relative w-[74%] shrink-0 snap-start overflow-hidden rounded-xl border border-outline bg-card sm:w-auto"
                >
                  <div className="relative aspect-[4/5] w-full bg-surface-raised">
                    {item.image_url ? (
                      <Image
                        src={getImageSrc(item.image_url)}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 74vw, (max-width: 1024px) 50vw, 20vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        loading="lazy"
                        unoptimized={isGoogleFormsImageUrl(item.image_url)}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground">
                        <Layers className="h-7 w-7 text-steel" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full border border-outline bg-background/70 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground backdrop-blur">
                      {item.brand_name ?? "—"}
                    </span>
                  </div>
                  <div className="space-y-1.5 p-4">
                    <h3 className="line-clamp-1 font-display text-base font-semibold text-foreground">
                      {item.name}
                    </h3>
                    <p className="text-xs capitalize text-muted-foreground">
                      {item.handle_type}
                    </p>
                    <span className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-steel">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      {item.is_clone
                        ? tHome("cloneBadge")
                        : item.is_placeholder
                          ? tHome("placeholderBadge")
                          : t("openCard")}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Steps */}
      <section className="border-b border-outline">
        <div className="site-container py-16 md:py-24">
          <div className="mb-10 flex items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="display-page text-foreground">{t("stepsTitle")}</h2>
            </div>
          </div>
          <ol className="grid gap-5 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, desc }, index) => (
              <li key={title} className="shell-card relative overflow-hidden p-6">
                <span
                  className="pointer-events-none absolute -right-2 -top-4 font-display text-[4.5rem] font-extrabold leading-none text-foreground/5"
                  aria-hidden="true"
                >
                  0{index + 1}
                </span>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-outline bg-surface-raised text-steel">
                  <Icon className="h-4 w-4" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {desc}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Categories */}
      <section className="border-b border-outline">
        <div className="site-container py-16 md:py-24">
          <div className="max-w-2xl">
            <h2 className="display-page mt-3 text-foreground">
              {t("categoriesTitle")}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("categoriesLead")}
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category, index) => (
              <div key={category.key} className="h-full">
                <Link
                  href="/tricks"
                  className="shell-card lift-card group flex h-full flex-col justify-between gap-6 p-6"
                >
                  <div className="space-y-3">
                    <span className="mono-spec text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      0{index + 1}
                    </span>
                    <h3 className="font-display text-xl font-semibold text-foreground">
                      {category.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {category.desc}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-steel">
                    {tHome("browseCategory", { category: category.name })}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden">
        <div className="site-container relative py-20 md:py-28">
          <div className="glass-panel mx-auto max-w-3xl p-8 text-center md:p-12">
            <ButterflyMark className="mx-auto h-10 w-10 text-steel" />
            <h2 className="display-page mt-5 text-foreground">
              {t("ctaTitle")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("ctaLead")}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/login">{t("ctaButton")}</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/tricks">{t("ctaSecondary")}</Link>
              </Button>
            </div>
            <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
              {tHome("safetyNotice")}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/legal/local-laws"
                className="text-xs font-medium text-steel hover:underline"
              >
                {tHome("safetyLaws")}
              </Link>
              <Link
                href="/legal/disclaimer"
                className="text-xs font-medium text-steel hover:underline"
              >
                {tHome("safetyDisclaimer")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
