import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { PrivacySettingsClient } from "@/components/account/PrivacySettingsClient";

export default async function PrivacySettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("account.privacy");
  const { userId, profile } = await getCurrentUserAndProfile();
  if (!userId || !profile) redirect(`/${locale}/login`);

  return (
    <div className="site-container max-w-3xl py-10 md:py-14">
      <div className="mb-6">
        <h1 className="display-page text-foreground">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <PrivacySettingsClient profile={profile} />
    </div>
  );
}