import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { canAccessAdmin, getCurrentUserAndProfile } from "@/lib/auth/session";
import {
  LayoutDashboard,
  Sparkles,
  Layers,
  Users,
  Trash2,
  ScrollText,
  ArrowLeft,
  Store,
  Flag,
  Settings,
} from "lucide-react";

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { userId, profile } = await getCurrentUserAndProfile();
  if (!userId || !canAccessAdmin(profile)) {
    redirect(`/${locale}`);
  }

  const t = await getTranslations("admin");
  const isAdmin = profile?.role === "admin";

  const links = [
    { href: "/admin", label: t("nav.dashboard"), icon: LayoutDashboard, adminOnly: false },
    { href: "/admin/tricks", label: t("nav.tricks"), icon: Sparkles, adminOnly: false },
    { href: "/admin/balisongs", label: t("nav.balisongs"), icon: Layers, adminOnly: false },
    { href: "/admin/marketplace", label: "Marketplace", icon: Store, adminOnly: false },
    { href: "/admin/reports", label: "Reports", icon: Flag, adminOnly: false },
    { href: "/admin/users", label: t("nav.users"), icon: Users, adminOnly: false },
    { href: "/admin/trash", label: t("nav.trash"), icon: Trash2, adminOnly: false },
    { href: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true },
    { href: "/admin/audit", label: t("nav.audit"), icon: ScrollText, adminOnly: true },
  ].filter((l) => !l.adminOnly || isAdmin);

  return (
    <div className="site-container py-8 md:py-12">
      <div className="mb-6 space-y-2">
        <span className="eyebrow">Admin console</span>
        <h1 className="display-page text-foreground">{t("title")}</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="shell-panel space-y-1 p-3">
            <nav
              className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
              aria-label="Admin"
            >
              {links.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors duration-150 hover:bg-surface hover:text-foreground"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-steel" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-2 border-t border-outline pt-2">
              <Link
                href="/"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t("backToSite")}
              </Link>
            </div>
          </div>
        </aside>

        <section className="min-w-0 space-y-6">{children}</section>
      </div>
    </div>
  );
}
