"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("statusPages");

  useEffect(() => {
    console.error("[page-error]", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="site-container flex min-h-[60dvh] max-w-md flex-col items-center justify-center py-10 text-center">
      <span className="inline-flex items-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-4 py-1.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-danger">
        {t("errorBadge")}
      </span>
      <h1 className="display-section mt-4 text-foreground">{t("errorTitle")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t("errorBody")}
      </p>
      <Button onClick={reset} className="mt-6">
        {t("retryLabel")}
      </Button>
    </div>
  );
}
