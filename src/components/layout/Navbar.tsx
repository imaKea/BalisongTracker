"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Menu, X, LogOut, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { NotificationsBell } from "@/components/layout/NotificationsBell";
import { countryCodeToFlag } from "@/lib/utils";
import { ButterflyMark } from "@/components/shared/Butterfly";
import type { Profile } from "@/types/database";

interface NavbarProps {
  profile: Profile | null;
  isAuthenticated: boolean;
}

export function Navbar({ profile, isAuthenticated }: NavbarProps) {
  const t = useTranslations("nav");
  const tBrand = useTranslations("brand");
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: t("home") },
    { href: "/tricks", label: t("tricks") },
    { href: "/balisongs", label: t("balisongs") },
    { href: "/marketplace", label: t("marketplace") },
    { href: "/guide", label: t("guide") },
  ];

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
    router.push("/");
  }

  const flag = countryCodeToFlag(profile?.country_code);
  const isModOrAdmin =
    profile?.role === "admin" || profile?.role === "moderator";
  const initial = (profile?.display_name || "U").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-outline bg-surface/85">
      <div className="site-container flex h-16 items-center justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            className="group flex min-w-0 items-center gap-2 rounded-lg text-foreground sm:gap-2.5"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center logo-mark rounded-lg border border-outline bg-surface-raised text-steel group-hover:border-steel">
              <ButterflyMark className="h-[18px] w-[18px]" />
            </span>
            <span className="truncate font-display text-base font-semibold tracking-tighter sm:text-[1.0625rem] sm:tracking-tight">
              {tBrand("name")}
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-2 text-sm transition-colors duration-150 ${
                    active
                      ? "bg-surface-raised font-medium text-steel"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <LanguageSwitcher />
          <ThemeToggle />

          {isAuthenticated ? <NotificationsBell /> : null}
          {isAuthenticated ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              {isModOrAdmin && (
                <Button asChild variant="outline" size="icon" aria-label={t("admin")}>
                  <Link href="/admin">
                    <Shield className="h-4 w-4" />
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="h-9 rounded-lg pl-1.5 pr-3"
              >
                <Link href="/account">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-primary font-mono text-[0.6875rem] font-semibold text-on-primary">
                    {flag || initial}
                  </span>
                  <span className="max-w-[9rem] truncate">
                    {profile?.display_name || t("account")}
                  </span>
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("logout")}
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button asChild size="sm" className="hidden h-9 sm:inline-flex">
              <Link href="/login">{t("login")}</Link>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="lg:hidden"
            aria-label={t("menu")}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="menu-enter border-t border-outline bg-surface lg:hidden">
          <nav className="site-container flex flex-col gap-1 py-4" aria-label="Mobile">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-3 text-sm transition-colors ${
                    active
                      ? "bg-surface-raised font-medium text-steel"
                      : "text-muted-foreground hover:bg-surface-raised hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-outline pt-3">
              {isAuthenticated ? (
                <>
                  <Link
                    href="/account"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-raised"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-primary font-mono text-[0.6875rem] text-on-primary">
                      {flag || initial}
                    </span>
                    {profile?.display_name || t("account")}
                  </Link>
                  {isModOrAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-sm font-medium text-steel hover:bg-surface-raised"
                    >
                      {t("admin")}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleSignOut();
                    }}
                    className="cursor-pointer rounded-lg px-3 py-2.5 text-left text-sm font-medium text-danger transition-colors hover:bg-danger/10"
                  >
                    {t("logout")}
                  </button>
                </>
              ) : (
                <Button asChild size="sm" className="w-full">
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    {t("login")}
                  </Link>
                </Button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
