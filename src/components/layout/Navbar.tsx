"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { NotificationsBell } from "@/components/layout/NotificationsBell";
import { Sidebar } from "@/components/layout/Sidebar";
import { GlobalSearch } from "@/components/search/GlobalSearch";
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  const navItems = [
    { href: "/", label: t("home") },
    { href: "/tricks", label: t("tricks") },
    { href: "/balisongs", label: t("balisongs") },
    { href: "/marketplace", label: t("marketplace") },
    { href: "/community", label: t("community") },
    { href: "/members", label: t("members") },
    { href: "/guide", label: t("guide") },
  ];

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
    router.push("/");
  }

  const displayName = profile?.display_name || t("account");
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-outline bg-surface/85 backdrop-blur">
        <div className="site-container flex h-16 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-4">
            <Button type="button" variant="ghost" size="icon" aria-label={t("openMenu")} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <Link href="/" className="group flex min-w-0 items-center gap-2 rounded-lg text-foreground">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-outline bg-surface-raised text-steel group-hover:border-steel">
                <ButterflyMark className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate font-display text-base font-semibold tracking-tighter sm:text-[1.0625rem]">
                {tBrand("name")}
              </span>
            </Link>
            <nav className="hidden items-center gap-0.5 xl:flex" aria-label={t("mainNav")}>
              {navItems.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                    className={`rounded-md px-2.5 py-2 text-sm transition-colors ${active ? "bg-surface-raised font-medium text-steel" : "text-muted-foreground hover:text-foreground"}`}>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={t("search")} onClick={() => setShowSearch((v) => !v)}>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
              </svg>
            </Button>
            {isAuthenticated ? <NotificationsBell /> : null}
            <div className="hidden sm:block"><LanguageSwitcher /></div>
            <div className="hidden sm:block"><ThemeToggle /></div>
            {isAuthenticated ? (
              <Button asChild variant="ghost" className="hidden h-9 items-center gap-2 rounded-full pl-1 pr-3 sm:inline-flex">
                <Link href="/account" aria-label={t("account")}>
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-[0.6875rem] font-semibold text-on-primary">
                      {initial}
                    </span>
                  )}
                  <span className="max-w-[8rem] truncate text-sm font-medium">{displayName}</span>
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/login">{t("login")}</Link>
              </Button>
            )}
          </div>
        </div>

        {showSearch && (
          <div className="menu-enter border-t border-outline bg-surface px-4 py-3">
            <div className="site-container max-w-xl">
              <GlobalSearch onDone={() => setShowSearch(false)} />
            </div>
          </div>
        )}
      </header>

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} isAuthenticated={isAuthenticated} profile={profile} onSignOut={handleSignOut} />
    </>
  );
}
