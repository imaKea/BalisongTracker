import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getStaticPage } from "@/lib/content/static-pages";
import { MarkdownContent } from "@/components/content/MarkdownContent";
import { TakedownForm } from "@/components/legal/TakedownForm";
import { Card, CardContent } from "@/components/ui/card";
const LEGAL_SLUGS = [
  "terms",
  "privacy",
  "rules",
  "local-laws",
  "disclaimer",
  "takedown",
  "affiliate",
] as const;

export default async function LegalPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  if (!LEGAL_SLUGS.includes(slug as (typeof LEGAL_SLUGS)[number])) {
    notFound();
  }

  const t = await getTranslations("legal");
  const page = await getStaticPage(slug);
  if (!page) {
    notFound();
  }

  const title = locale === "vi" ? page.title_vi : page.title_en;
  const content = locale === "vi" ? page.content_vi : page.content_en;

  return (
    <div className="site-container max-w-6xl py-10 md:py-14">
      <div className="grid min-w-0 gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="min-w-0 space-y-2 lg:sticky lg:top-24 lg:self-start">
          <h2 className="px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {t("title")}
          </h2>
          <nav className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0" aria-label={t("title")}>
            {LEGAL_SLUGS.map((item) => {
              const active = item === slug;
              return (
                <Link
                  key={item}
                  href={`/legal/${item}`}
                  className={`shrink-0 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
                    active
                      ? "bg-primary/15 font-medium text-steel"
                      : "text-muted-foreground hover:bg-surface-raised hover:text-foreground"
                  }`}
                >
                  {t(`links.${item}`)}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="space-y-6">
          <div className="space-y-1.5">
            <p className="eyebrow">{t("lastUpdated")}</p>
            <h1 className="display-page text-foreground">{title}</h1>
          </div>

          <Card>
            <CardContent className="p-6 pt-6 sm:p-8 sm:pt-8">
              <MarkdownContent content={content} />
            </CardContent>
          </Card>

          {slug === "takedown" && <TakedownForm />}
        </div>
      </div>
    </div>
  );
}
