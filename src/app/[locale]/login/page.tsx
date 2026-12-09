import { setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile, needsOnboarding } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { userId, profile } = await getCurrentUserAndProfile();
  if (userId) {
    if (needsOnboarding(profile)) {
      redirect(`/${locale}/onboarding`);
    }
    redirect(`/${locale}`);
  }

  return (
    <div className="site-container flex min-h-[calc(100vh-12rem)] max-w-7xl items-center justify-center py-12">
      <LoginForm />
    </div>
  );
}
