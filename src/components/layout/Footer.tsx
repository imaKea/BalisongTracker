import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ButterflyMark } from "@/components/shared/Butterfly";

const LEGAL_SLUGS = [
  "terms",
  "privacy",
  "rules",
  "local-laws",
  "disclaimer",
  "takedown",
  "affiliate",
] as const;

export function Footer() {
  const t = useTranslations("footer");
  const tBrand = useTranslations("brand");
  const tNav = useTranslations("nav");
  const tLegal = useTranslations("legal.links");

  return (
    <footer className="mt-auto border-t border-outline bg-surface/70 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="site-container py-12">
        <div className="grid gap-8 border-b border-outline pb-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-2.5 text-foreground">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-outline bg-surface-raised text-steel">
                <ButterflyMark className="h-[18px] w-[18px]" />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">
                {tBrand("name")}
              </span>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              {tBrand("tagline")}
            </p>
            <p className="max-w-sm rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
              {t("disclaimer")}
            </p>
          </div>

          <div className="md:col-span-3">
            <h4 className="mb-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {t("navigation")}
            </h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/" className="transition-colors hover:text-steel">
                  {tNav("home")}
                </Link>
              </li>
              <li>
                <Link href="/tricks" className="transition-colors hover:text-steel">
                  {tNav("tricks")}
                </Link>
              </li>
              <li>
                <Link href="/balisongs" className="transition-colors hover:text-steel">
                  {tNav("balisongs")}
                </Link>
              </li>
              <li>
                <Link href="/marketplace" className="transition-colors hover:text-steel">
                  {tNav("marketplace")}
                </Link>
              </li>
              <li>
                <Link href="/community" className="transition-colors hover:text-steel">
                  {tNav("community")}
                </Link>
              </li>
              <li>
                <Link href="/members" className="transition-colors hover:text-steel">
                  {tNav("members")}
                </Link>
              </li>
              <li>
                <Link href="/guide" className="transition-colors hover:text-steel">
                  {tNav("guide")}
                </Link>
              </li>
              <li>
                <Link href="/landing" className="transition-colors hover:text-steel">
                  {t("showcase")}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h4 className="mb-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {t("legal")}
            </h4>
            <ul className="grid grid-cols-1 gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              {LEGAL_SLUGS.map((slug) => (
                <li key={slug}>
                  <Link
                    href={`/legal/${slug}`}
                    className="transition-colors hover:text-steel"
                  >
                    {tLegal(slug)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {tBrand("name")}
          </p>
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.12em]">
            {t("bottomLine")}
          </p>
        </div>
      </div>
    </footer>
  );
}
