import { setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile, needsOnboarding } from "@/lib/auth/session";
import { OnboardingForm } from "@/components/auth/OnboardingForm";

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { userId, profile } = await getCurrentUserAndProfile();
  if (!userId) {
    redirect(`/${locale}/login`);
  }

  if (!needsOnboarding(profile)) {
    redirect(`/${locale}`);
  }

  return (
    <div className="site-container flex min-h-[calc(100vh-12rem)] max-w-7xl items-center justify-center py-12">
      <OnboardingForm
        initialDisplayName={profile?.display_name}
        initialCountryCode={profile?.country_code}
      />
    </div>
  );
}
