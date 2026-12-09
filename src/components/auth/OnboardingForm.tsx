"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { COUNTRIES } from "@/lib/countries";
import { countryCodeToFlag } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function OnboardingForm({
  initialDisplayName,
  initialCountryCode,
}: {
  initialDisplayName?: string | null;
  initialCountryCode?: string | null;
}) {
  const t = useTranslations("onboarding");
  const locale = useLocale() as "en" | "vi";
  const router = useRouter();

  const [displayName, setDisplayName] = useState(initialDisplayName || "");
  const [countryCode, setCountryCode] = useState(initialCountryCode || "VN");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "vi">(
    locale
  );
  const [confirmAgeAndTerms, setConfirmAgeAndTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    if (!confirmAgeAndTerms) {
      setErrorKey("termsRequired");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          countryCode,
          preferredLanguage,
          confirmAgeAndTerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey(data.error || "generic");
      } else {
        router.refresh();
        router.push("/", { locale: preferredLanguage });
      }
    } catch {
      setErrorKey("generic");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <span className="eyebrow">Setup · 01 / 01</span>
        <CardTitle className="text-2xl">{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorKey && (
            <div
              role="alert"
              className="rounded-lg border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
            >
              {t(`errors.${errorKey}` as Parameters<typeof t>[0])}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="displayName">{t("displayNameLabel")}</Label>
            <Input
              id="displayName"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_\-]{3,24}"
              placeholder={t("displayNamePlaceholder")}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t("displayNameHint")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="countryCode">{t("countryLabel")}</Label>
              <select
                id="countryCode"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="select-field"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {countryCodeToFlag(c.code)} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="preferredLanguage">{t("languageLabel")}</Label>
              <select
                id="preferredLanguage"
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as "en" | "vi")
                }
                className="select-field"
              >
                <option value="en">English</option>
                <option value="vi">Tiếng Việt</option>
              </select>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-outline bg-surface-raised p-3.5">
            <Checkbox
              id="confirmAgeAndTerms"
              checked={confirmAgeAndTerms}
              onCheckedChange={(checked) =>
                setConfirmAgeAndTerms(checked === true)
              }
              className="mt-0.5"
            />
            <label
              htmlFor="confirmAgeAndTerms"
              className="cursor-pointer text-sm leading-relaxed text-foreground"
            >
              {t("termsPrefix")}{" "}
              <Link
                href="/legal/terms"
                className="text-steel underline underline-offset-2 hover:text-foreground"
                target="_blank"
              >
                {t("termsLink")}
              </Link>{" "}
              {t("and")}{" "}
              <Link
                href="/legal/rules"
                className="text-steel underline underline-offset-2 hover:text-foreground"
                target="_blank"
              >
                {t("rulesLink")}
              </Link>
              .
            </label>
          </div>

          <Button type="submit" className="w-full h-11" disabled={loading}>
            {loading ? t("submitting") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
