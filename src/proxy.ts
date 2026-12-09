import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "@/i18n/routing";
import { needsOnboarding } from "@/lib/auth/session";

const intlMiddleware = createIntlMiddleware(routing);

const PROTECTED_SEGMENTS = ["/account", "/onboarding", "/admin"];
const ONBOARDING_EXEMPT_SEGMENTS = ["/onboarding", "/legal", "/login"];

function extractLocale(pathname: string): "en" | "vi" {
  const seg = pathname.split("/")[1];
  return seg === "vi" ? "vi" : "en";
}

function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(en|vi)(\/.*)?$/);
  return match ? match[2] || "/" : pathname;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip intl middleware for API routes
  if (pathname.startsWith("/api")) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return res;
  }

  const response = intlMiddleware(request);
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

  const locale = extractLocale(pathname);
  const pathWithoutLocale = stripLocale(pathname);

  const isProtected = PROTECTED_SEGMENTS.some((seg) =>
    pathWithoutLocale.startsWith(seg)
  );

  // Fast-path: anonymous requests need no Supabase round trips
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));

  if (!hasAuthCookie) {
    if (isProtected) {
      const loginUrl = new URL(`/${locale}/login`, request.url);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;

  if (!userId && isProtected) {
    const loginUrl = new URL(`/${locale}/login`, request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (userId) {
    const isExempt = ONBOARDING_EXEMPT_SEGMENTS.some((seg) =>
      pathWithoutLocale.startsWith(seg)
    );
    if (!isExempt) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, is_18_plus, accepted_terms_at")
        .eq("id", userId)
        .maybeSingle();

      if (needsOnboarding(profile)) {
        const onboardingUrl = new URL(`/${locale}/onboarding`, request.url);
        return NextResponse.redirect(onboardingUrl);
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};
