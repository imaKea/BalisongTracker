import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin.dashboard");
  const tNav = await getTranslations("admin.nav");

  const admin = createAdminSupabaseClient();
  let counts = {
    users: 0,
    tricks: 0,
    pendingTricks: 0,
    balisongs: 0,
    openReports: 0,
  };
  let recentLogs: {
    id: string;
    action: string;
    target_table: string;
    created_at: string;
  }[] = [];

  if (admin) {
    const [u, tr, ptr, ba, rep, logs] = await Promise.all([
      admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null),
      admin
        .from("tricks")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .is("deleted_at", null),
      admin
        .from("tricks")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending")
        .is("deleted_at", null),
      admin
        .from("balisongs")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .is("deleted_at", null),
      admin
        .from("reports")
        .select("id", { count: "exact", head: true })
        .in("status", ["new", "in_progress"]),
      admin
        .from("audit_logs")
        .select("id, action, target_table, created_at")
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

    counts = {
      users: u.count ?? 0,
      tricks: tr.count ?? 0,
      pendingTricks: ptr.count ?? 0,
      balisongs: ba.count ?? 0,
      openReports: rep.count ?? 0,
    };
    recentLogs = logs.data ?? [];
  }

  const statCards = [
    { label: t("users"), value: counts.users },
    { label: t("tricks"), value: counts.tricks },
    { label: t("pendingTricks"), value: counts.pendingTricks },
    { label: t("balisongs"), value: counts.balisongs },
    { label: t("openReports"), value: counts.openReports },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((stat, index) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {stat.label}
              </span>
              <span className="mono-spec text-[0.625rem] uppercase tracking-[0.12em] text-outline">
                0{index + 1}
              </span>
            </div>
            <div className="mono-spec mt-2 text-3xl font-semibold tabular-nums text-foreground">
              {stat.value}
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("quickQueues")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link href="/admin/tricks">
              {tNav("tricks")} ({counts.pendingTricks})
            </Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link href="/admin/balisongs">{tNav("balisongs")}</Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link href="/admin/users">{tNav("users")}</Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link href="/admin/trash">{tNav("trash")}</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("recentActivity")}</CardTitle>
        </CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recent activity.</p>
          ) : (
            <ul className="divide-y divide-outline text-sm">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <span>
                    <span className="mono-spec text-xs text-steel">
                      {log.action}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      on {log.target_table}
                    </span>
                  </span>
                  <span className="mono-spec text-[0.6875rem] text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
