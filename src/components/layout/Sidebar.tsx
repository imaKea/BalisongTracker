"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { X, Bookmark, History, Award, ShieldAlert, Ban, SlidersHorizontal, UserCog, Shield, LogOut, LogIn } from "lucide-react";
import { ButterflyMark } from "@/components/shared/Butterfly";
import type { Profile } from "@/types/database";

type Props = {
  open: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  profile: Profile | null;
  onSignOut: () => void;
};

export function Sidebar({ open, onClose, isAuthenticated, profile, onSignOut }: Props) {
  const t = useTranslations("nav");
  const tBrand = useTranslations("brand");
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const isModOrAdmin = profile?.role === "admin" || profile?.role === "moderator";

  const main = [
    { href: "/", label: t("home"), icon: null },
    { href: "/tricks", label: t("tricks"), icon: null },
    { href: "/balisongs", label: t("balisongs"), icon: null },
    { href: "/marketplace", label: t("marketplace"), icon: null },
    { href: "/community", label: t("community"), icon: null },
    { href: "/members", label: t("members"), icon: null },
    { href: "/guide", label: t("guide"), icon: null },
    { href: "/followers", label: t("followers"), icon: null },
    { href: "/following", label: t("following"), icon: null },
  ];

  const secondary = isAuthenticated ? [
    { href: "/saved", label: t("saved"), icon: Bookmark },
    { href: "/activity", label: t("activity"), icon: History },
    { href: "/reputation", label: t("reputation"), icon: Award },
    { href: "/moderation", label: t("moderation"), icon: ShieldAlert },
    { href: "/settings/blocked", label: t("blockedUsers"), icon: Ban },
    { href: "/settings/privacy", label: t("privacySettings"), icon: SlidersHorizontal },
    { href: "/settings/account", label: t("accountSettings"), icon: UserCog },
    ...(isModOrAdmin ? [{ href: "/admin", label: t("admin"), icon: Shield }] : []),
  ] : [];

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={t("closeMenu")} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="menu-enter absolute left-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col border-r border-outline bg-surface shadow-2xl">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-outline px-4">
          <Link href="/" onClick={onClose} className="flex items-center gap-2 text-foreground">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-outline bg-surface-raised text-steel">
              <ButterflyMark className="h-4 w-4" />
            </span>
            <span className="font-display text-sm font-semibold tracking-tight">{tBrand("name")}</span>
          </Link>
          <button type="button" aria-label={t("closeMenu")} onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-surface-raised hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Sidebar">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("explore")}</p>
          <div className="space-y-1">
            {main.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} onClick={onClose} aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${active ? "bg-surface-raised font-medium text-steel" : "text-muted-foreground hover:bg-surface-raised hover:text-foreground"}`}>
                  {item.label}
                </Link>
              );
            })}
          </div>

          {isAuthenticated && secondary.length > 0 && (
            <>
              <p className="mt-6 px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("yourSpace")}</p>
              <div className="space-y-1">
                {secondary.map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link key={item.href} href={item.href} onClick={onClose} aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${active ? "bg-surface-raised font-medium text-steel" : "text-muted-foreground hover:bg-surface-raised hover:text-foreground"}`}>
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </nav>

        <div className="shrink-0 border-t border-outline p-3">
          {isAuthenticated ? (
            <button type="button" onClick={() => { onClose(); onSignOut(); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-danger hover:bg-danger/10">
              <LogOut className="h-4 w-4" />
              {t("logout")}
            </button>
          ) : (
            <Link href="/login" onClick={onClose} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-on-primary bg-primary">
              <LogIn className="h-4 w-4" />
              {t("login")}
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
