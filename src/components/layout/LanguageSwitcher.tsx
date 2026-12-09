"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

export function LanguageSwitcher() {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("language");

  function switchTo(nextLocale: AppLocale) {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-full border border-outline bg-surface-raised p-0.5"
      role="group"
      aria-label={t("switch")}
    >
      <button
        type="button"
        onClick={() => switchTo("en")}
        aria-pressed={locale === "en"}
        className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 font-mono sm:min-h-8 text-[0.625rem] font-medium tracking-[0.08em] transition-colors duration-150 ${
          locale === "en"
            ? "bg-primary text-on-primary"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => switchTo("vi")}
        aria-pressed={locale === "vi"}
        className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 font-mono sm:min-h-8 text-[0.625rem] font-medium tracking-[0.08em] transition-colors duration-150 ${
          locale === "vi"
            ? "bg-primary text-on-primary"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        VI
      </button>
    </div>
  );
}
