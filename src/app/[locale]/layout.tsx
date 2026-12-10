import type { Metadata, Viewport } from "next";
import {
  Be_Vietnam_Pro,
  Bricolage_Grotesque,
  JetBrains_Mono,
} from "next/font/google";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { Navbar } from "@/components/layout/Navbar";
import { BackgroundFX } from "@/components/layout/BackgroundFX";
import { Footer } from "@/components/layout/Footer";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { getCurrentUserAndProfile, needsOnboarding } from "@/lib/auth/session";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B080D" },
    { media: "(prefers-color-scheme: light)", color: "#FFF9FA" },
  ],
};

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('bt-theme');if(t!=='light'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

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
    <html
      lang={locale}
      className={`${beVietnamPro.variable} ${bricolage.variable} ${jetBrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-background font-sans text-foreground">
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
            disableTransitionOnChange
          >
            <BackgroundFX />
            <Navbar profile={profile} isAuthenticated={Boolean(userId)} />
            <main className="flex-1">{children}</main>
            <Footer />
            <MobileTabBar isAuthenticated={Boolean(userId)} />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
