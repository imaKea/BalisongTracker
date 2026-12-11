import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Butterfly } from "@/components/shared/Butterfly";

export default async function NotFoundPage() {
  const t = await getTranslations("statusPages");

  return (
    <div className="site-container flex min-h-[60dvh] max-w-md flex-col items-center justify-center py-10 text-center">
      <Butterfly className="h-24 w-auto -rotate-6 text-steel" />
      <span className="mt-4 inline-flex items-center rounded-full border border-outline bg-surface-raised px-4 py-1.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-steel">
        404
      </span>
      <h1 className="display-section mt-4 text-foreground">{t("notFoundTitle")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t("notFoundBody")}
      </p>
      <Button asChild className="mt-6">
        <Link href="/">{t("backHome")}</Link>
      </Button>
    </div>
  );
}
