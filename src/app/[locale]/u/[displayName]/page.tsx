import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { countryCodeToFlag } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { BbcodeRenderer } from "@/components/shared/BbcodeRenderer";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ShieldCheck } from "lucide-react";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ locale: string; displayName: string }>;
}) {
  const { locale, displayName } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("publicProfile");
  const tCommon = await getTranslations("common");
  const tCollection = await getTranslations("collection.lists");

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    notFound();
  }

  const decodedName = decodeURIComponent(displayName);
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .ilike("display_name", decodedName)
    .is("deleted_at", null)
    .eq("is_banned", false)
    .maybeSingle();

  if (!profile) {
    notFound();
  }

  const flag = countryCodeToFlag(profile.country_code);
  const joinedDate = new Date(profile.created_at).toLocaleDateString(
    locale === "vi" ? "vi-VN" : "en-US",
    { year: "numeric", month: "short", day: "numeric" }
  );

  // Load trick progress summary if public
  const progressBars: {
    key: string;
    name: string;
    done: number;
    total: number;
  }[] = [];

  if (profile.show_trick_progress) {
    const [catRes, tricksRes, progRes] = await Promise.all([
      supabase
        .from("trick_categories")
        .select("key, name_en, name_vi, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("tricks")
        .select("id, category")
        .eq("status", "published")
        .is("deleted_at", null),
      supabase
        .from("user_trick_progress")
        .select("trick_id")
        .eq("user_id", profile.id)
        .in("status", ["landed", "mastered"]),
    ]);

    const doneIds = new Set((progRes.data ?? []).map((p) => p.trick_id));
    const counts = new Map<string, { total: number; done: number }>();

    for (const tr of tricksRes.data ?? []) {
      const c = counts.get(tr.category) ?? { total: 0, done: 0 };
      c.total += 1;
      if (doneIds.has(tr.id)) c.done += 1;
      counts.set(tr.category, c);
    }

    for (const cat of catRes.data ?? []) {
      const c = counts.get(cat.key) ?? { total: 0, done: 0 };
      progressBars.push({
        key: cat.key,
        name: locale === "vi" ? cat.name_vi : cat.name_en,
        done: c.done,
        total: c.total,
      });
    }
  }

  let publicCollection: {
    id: string;
    list_type: "using" | "collection" | "wishlist" | "want_to_trade";
    custom_name: string | null;
    balisong: { name: string; slug: string; is_clone: boolean } | null;
  }[] = [];

  if (profile.show_collection) {
    const { data: colRows } = await supabase
      .from("user_collection")
      .select("id, list_type, custom_name, balisong:balisongs(name, slug, is_clone)")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false });

    if (colRows) {
      publicCollection = colRows.map((r) => ({
        ...r,
        balisong: Array.isArray(r.balisong) ? r.balisong[0] ?? null : r.balisong,
      }));
    }
  }

  return (
    <div className="site-container max-w-4xl space-y-6 py-10 md:py-14">
      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-outline bg-surface-raised">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || "Avatar"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-xl font-bold text-steel">
                  {(profile.display_name || "U")[0].toUpperCase()}
                </span>
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="display-section text-foreground">
                  {flag ? `${flag} ` : ""}
                  {profile.display_name}
                </h1>
                {profile.is_verified && (
                  <Badge className="gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {tCommon("verified")}
                  </Badge>
                )}
              </div>
              <p className="mono-spec text-xs uppercase tracking-[0.12em] text-muted-foreground">
                {t("memberSince", { date: joinedDate })}
              </p>
            </div>
          </div>
          {profile.bio && (
            <div className="border-t border-outline pt-3">
              <BbcodeRenderer content={profile.bio} />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("progressTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {!profile.show_trick_progress ? (
              <p className="text-sm text-muted-foreground">
                {t("progressHidden")}
              </p>
            ) : (
              <div className="space-y-3">
                {progressBars.map((bar) => {
                  const pct =
                    bar.total > 0
                      ? Math.round((bar.done / bar.total) * 100)
                      : 0;
                  return (
                    <div key={bar.key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{bar.name}</span>
                        <span className="text-muted-foreground">
                          {bar.done}/{bar.total}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-raised">
                        <div
                          className="h-full rounded-full bg-steel"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("collectionTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {!profile.show_collection ? (
              <p className="text-sm text-muted-foreground">
                {t("collectionHidden")}
              </p>
            ) : publicCollection.length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {publicCollection.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      {item.balisong ? item.balisong.name : item.custom_name}
                    </span>
                    <Badge variant="secondary" className="shrink-0">
                      {tCollection(item.list_type)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("listingsTitle")} &amp; {t("reviewsTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t("listingsPhase4")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
