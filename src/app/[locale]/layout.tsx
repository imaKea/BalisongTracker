import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { Navbar } from "@/components/layout/Navbar";
import { BackgroundFX } from "@/components/layout/BackgroundFX";
import { RecoveryRedirect } from "@/components/auth/RecoveryRedirect";
import { Footer } from "@/components/layout/Footer";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { getCurrentUserAndProfile, needsOnboarding } from "@/lib/auth/session";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const { userId, profile } = await getCurrentUserAndProfile();

  // Onboarding gate (authorization belongs in server components, not proxy).
  // Exempt pages let a new user finish onboarding or read legal terms.
  const pathname = ((await headers()).get("x-pathname") || "").replace(
    /^\/(en|vi)(?=\/|$)/,
    ""
  );
  const onboardingExempt = ["/onboarding", "/legal", "/login"];
  if (
    userId &&
    needsOnboarding(profile) &&
    !onboardingExempt.some((seg) => pathname.startsWith(seg))
  ) {
    redirect(`/${locale}/onboarding`);
  }

  return (
    <NextIntlClientProvider messages={messages}>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
        disableTransitionOnChange
      >
        <BackgroundFX />
        <RecoveryRedirect />
        <Navbar profile={profile} isAuthenticated={Boolean(userId)} />
        <main className="flex-1">{children}</main>
        <Footer />
        <MobileTabBar isAuthenticated={Boolean(userId)} />
      </ThemeProvider>
    </NextIntlClientProvider>
  );
}
