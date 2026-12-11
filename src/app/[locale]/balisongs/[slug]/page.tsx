import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { BalisongRatings } from "@/components/balisongs/BalisongRatings";
import { SaveResourceButton } from "@/components/ui/SaveResourceButton";
import { BalisongGallery } from "@/components/balisongs/BalisongGallery";
import { QuickAddCollection } from "@/components/balisongs/QuickAddCollection";
import { CollapsibleDescription } from "@/components/content/CollapsibleDescription";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, ExternalLink } from "lucide-react";

export default async function BalisongDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("balisongs");

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    notFound();
  }

  const { data: item } = await supabase
    .from("balisongs")
    .select(
      "*, brand:brands(name, slug, website_url), images:balisong_images(id, url, is_primary, sort_order)"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle();

  if (!item) {
    notFound();
  }

  const brand = Array.isArray(item.brand) ? item.brand[0] : item.brand;
  const images = [...(Array.isArray(item.images) ? item.images : [])].sort(
    (a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.sort_order - b.sort_order;
    }
  );

  // Community counts only (no names)
  const [ownersRes, wishersRes] = await Promise.all([
    supabase
      .from("user_collection")
      .select("id", { count: "exact", head: true })
      .eq("balisong_id", item.id)
      .in("list_type", ["collection", "using"]),
    supabase
      .from("user_collection")
      .select("id", { count: "exact", head: true })
      .eq("balisong_id", item.id)
      .eq("list_type", "wishlist"),
  ]);

  const { userId } = await getCurrentUserAndProfile();
  let initialLists: ("using" | "collection" | "wishlist" | "want_to_trade")[] = [];
  if (userId) {
    const { data: userRows } = await supabase
      .from("user_collection")
      .select("list_type")
      .eq("user_id", userId)
      .eq("balisong_id", item.id);
    initialLists = (userRows ?? []).map((r) => r.list_type);
  }

  const specs = (item.specs ?? {}) as Record<string, string | undefined>;
  const description = locale === "vi" ? item.description_vi : item.description_en;

  return (
    <div className="site-container max-w-5xl space-y-6 py-10 md:py-14">
      <Link
        href="/balisongs"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-steel"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("backToCatalog")}
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <BalisongGallery images={images} alt={item.name} />

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {item.is_clone && <Badge variant="danger">{t("cloneBadge")}</Badge>}
            {item.is_placeholder && (
              <Badge variant="warning">{t("placeholderBadge")}</Badge>
            )}
            <Badge variant="secondary" className="capitalize">
              {item.handle_type}
            </Badge>
            {item.pivot_type && (
              <Badge variant="outline" className="capitalize">
                {item.pivot_type}
              </Badge>
            )}
          </div>

          <div>
            <p className="eyebrow">{brand?.name || "—"}</p>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="display-page mt-1.5 text-foreground">{item.name}</h1>
              {userId ? <SaveResourceButton resourceType="balisong" resourceId={item.id} /> : null}
            </div>
            {item.is_clone && item.clone_of_text && (
              <p className="mt-1 text-sm text-danger">
                {t("cloneOf", { model: item.clone_of_text })}
              </p>
            )}
          </div>

          <p className="mono-spec text-xs uppercase tracking-[0.12em] text-muted-foreground">
            {t("communityCounts", {
              owners: ownersRes.count ?? 0,
              wishers: wishersRes.count ?? 0,
            })}
          </p>

          {item.official_store_url && (
            <Button asChild size="lg" className="w-full sm:w-auto">
              <a
                href={item.official_store_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {t("viewOfficialStore")}
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          )}

          <div className="pt-2 space-y-2">
            <QuickAddCollection
              balisongId={item.id}
              initialLists={initialLists}
              isAuthenticated={Boolean(userId)}
            />
          </div>

          <div className="space-y-1 rounded-lg border border-outline bg-surface-raised p-3 text-xs text-muted-foreground">
            <p>{t("illustrationNote")}</p>
            {item.source_credit_text && (
              <p>
                {t("sourceCredit")}:{" "}
                {item.source_credit_url ? (
                  <a
                    href={item.source_credit_url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-steel hover:underline"
                  >
                    {item.source_credit_text}
                  </a>
                ) : (
                  <span className="text-foreground">
                    {item.source_credit_text}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Specs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("specs.title")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="border-l-2 border-steel/40 pl-3">
            <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.handleType")}</span>
            <span className="mono-spec capitalize font-medium">{item.handle_type}</span>
          </div>
          {item.materials && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.materials")}</span>
              <span className="font-medium">{item.materials}</span>
            </div>
          )}
          {item.approx_price !== null && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.approxPrice")}</span>
              <span className="mono-spec font-medium">
                ~{item.approx_price} {item.currency}
              </span>
            </div>
          )}
          {specs.length && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.length")}</span>
              <span className="mono-spec font-medium">{specs.length}</span>
            </div>
          )}
          {specs.weight && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.weight")}</span>
              <span className="mono-spec font-medium">{specs.weight}</span>
            </div>
          )}
          {specs.blade && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.blade")}</span>
              <span className="font-medium">{specs.blade}</span>
            </div>
          )}
          {item.pivot_type && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.pivot")}</span>
              <span className="mono-spec capitalize font-medium">{item.pivot_type}</span>
            </div>
          )}
          {specs.pivot_system && (
            <div className="border-l-2 border-steel/40 pl-3">
              <span className="block text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">{t("specs.pivot")}</span>
              <span className="font-medium">{specs.pivot_system}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {description && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("description")}</CardTitle>
          </CardHeader>
          <CardContent>
            <CollapsibleDescription
              content={description}
              className="text-sm sm:text-base leading-relaxed text-muted-foreground"
            />
          </CardContent>
        </Card>
      )}
      <BalisongRatings balisongId={item.id} currentUserId={userId} />
    </div>
  );
}
