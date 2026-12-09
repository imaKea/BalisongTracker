"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Home, Sparkles, Layers, Store, User } from "lucide-react";

export function MobileTabBar({ isAuthenticated }: { isAuthenticated: boolean }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const items = [
    { href: "/", label: t("home"), icon: Home },
    { href: "/tricks", label: t("tricks"), icon: Sparkles },
    { href: "/balisongs", label: t("balisongs"), icon: Layers },
    { href: "/marketplace", label: t("marketplace"), icon: Store },
    {
      href: isAuthenticated ? "/account" : "/login",
      label: isAuthenticated ? t("account") : t("login"),
      icon: User,
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-outline bg-surface/95 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid h-16 grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-medium transition-colors ${
                active ? "tab-active text-steel" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-steel" />
              )}
              <Icon className="h-5 w-5" />
              <span className="text-[10px] leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
