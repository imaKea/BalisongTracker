import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getStaticPage } from "@/lib/content/static-pages";
import { MarkdownContent } from "@/components/content/MarkdownContent";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BookOpen, ArrowRight } from "lucide-react";

export default async function GuidePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("guide");

  const page = await getStaticPage("guide");
  const title =
    locale === "vi" ? page?.title_vi || t("title") : page?.title_en || t("title");
  const content =
    locale === "vi" ? page?.content_vi || "" : page?.content_en || "";

  return (
    <div className="site-container max-w-4xl space-y-8 py-10 md:py-14">
      <div className="space-y-3">
        <span className="eyebrow flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5" />
          {t("badge")}
        </span>
        <h1 className="display-page text-foreground">{title}</h1>
        <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <Card>
        <CardContent className="p-6 pt-6 sm:p-8 sm:pt-8">
          <MarkdownContent content={content} />
        </CardContent>
      </Card>

      <Card className="border-steel/30 bg-primary/5">
        <CardContent className="flex flex-col gap-4 p-6 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-foreground">
              {t("nextStepsTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("nextStepsBody")}
            </p>
          </div>
          <Button asChild className="shrink-0">
            <Link href="/tricks">
              {t("nextStepsCta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
