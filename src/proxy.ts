import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

/**
 * Lightweight edge layer. Allowed work ONLY:
 *  - locale negotiation for next-intl
 *  - noindex headers on every response
 *  - a cheap session-cookie presence check for protected path prefixes
 *  - forwarding `x-pathname` to server components
 *
 * NO database queries, role lookups, heavy crypto, external calls or image
 * processing here. Authorization and the onboarding gate live in server
 * layouts/components (see `src/app/[locale]/layout.tsx`) and in RLS.
 */
const intlMiddleware = createIntlMiddleware(routing);

const PROTECTED_SEGMENTS = ["/account", "/onboarding", "/admin", "/marketplace/new"];
const NOINDEX = "noindex, nofollow, noarchive";

function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(en|vi)(\/.*)?$/);
  return match ? match[2] || "/" : pathname;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Tiny header read by the server layout for the onboarding gate.
  request.headers.set("x-pathname", pathname);
  const response = intlMiddleware(request);
  response.headers.set("X-Robots-Tag", NOINDEX);

  const pathWithoutLocale = stripLocale(pathname);
  const isProtected = PROTECTED_SEGMENTS.some((seg) =>
    pathWithoutLocale.startsWith(seg)
  );
  if (!isProtected) return response;

  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasAuthCookie) {
    const locale = pathname.startsWith("/vi") ? "vi" : "en";
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  return response;
}

export const config = {
  // Skip static files, images, fonts, manifest, service worker, _next assets.
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
