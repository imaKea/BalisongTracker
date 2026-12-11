import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { countryCodeToFlag } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { BbcodeRenderer } from "@/components/shared/BbcodeRenderer";
import { Link } from "@/i18n/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ShieldCheck } from "lucide-react";
import { FollowButton } from "@/components/ui/FollowButton";
import { BlockButton } from "@/components/ui/BlockButton";
import { MuteButton } from "@/components/ui/MuteButton";
import { ProfileActions } from "@/components/profile/ProfileActions";
import { ReportButton } from "@/components/ui/ReportButton";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ locale: string; displayName: string }>;
}) {
  const { locale, displayName } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("publicProfile");
  const tNav = await getTranslations("nav");
  const tCommon = await getTranslations("common");
  const tCollection = await getTranslations("collection.lists");
  const tMarketplace = await getTranslations("marketplace");

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    notFound();
  }

  const decodedName = decodeURIComponent(displayName);
  let { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, bio, avatar_url, country_code, created_at, is_verified, show_trick_progress, show_collection, show_bio, show_country, show_activity, show_followers, show_following, username, social_links, cover_url, show_social_links")
    .ilike("display_name", decodedName)
    .is("deleted_at", null)
    .eq("is_banned", false)
    .maybeSingle();
  if (!profile) {
    const byUsername = await supabase
      .from("profiles")
      .select("id, display_name, bio, avatar_url, country_code, created_at, is_verified, show_trick_progress, show_collection, show_bio, show_country, show_activity, show_followers, show_following, username, social_links, cover_url, show_social_links")
      .ilike("username", decodedName)
      .is("deleted_at", null)
      .eq("is_banned", false)
      .maybeSingle();
    profile = byUsername.data;
  }

  if (!profile) {
    notFound();
  }

  const { data: { user } } = await supabase.auth.getUser();
  const isOwner = user?.id === profile.id;
  let isFollowing = false;
  let isBlocked = false;
  let isMuted = false;
  if (user && !isOwner) {
    const [{ data: followRow }, { data: blockRow }, { data: muteRow }] = await Promise.all([
      supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", profile.id).maybeSingle(),
      supabase.from("blocks").select("blocker_id").eq("blocker_id", user.id).eq("blocked_id", profile.id).maybeSingle(),
      supabase.from("mutes").select("muter_id").eq("muter_id", user.id).eq("muted_id", profile.id).maybeSingle(),
    ]);
    isFollowing = !!followRow;
    isBlocked = !!blockRow;
    isMuted = !!muteRow;
  }

  const flag = countryCodeToFlag(profile.country_code);
  const joinedDate = new Date(profile.created_at).toLocaleDateString(
    locale === "vi" ? "vi-VN" : "en-US",
    { year: "numeric", month: "short", day: "numeric" }
  );

  const [{ count: followersCount }, { count: followingCount }] = await Promise.all([
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
  ]);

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

  const [activeListingsRes, soldListingsRes, reviewsRes] = await Promise.all([
    supabase
      .from("listings")
      .select("id, title, status, type, price, currency, created_at")
      .eq("seller_id", profile.id)
      .eq("status", "active")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", profile.id)
      .eq("status", "sold")
      .is("deleted_at", null),
    supabase
      .from("reviews")
      .select("id, rating, comment, reply, created_at, reviewer:profiles!reviews_reviewer_id_fkey(display_name, deleted_at)")
      .eq("reviewee_id", profile.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  // Public activity (privacy-controlled)
  const { data: earnedBadges } = await supabase.from("earned_badges").select("id, earned_at, badges(badge_type, criteria_en, criteria_vi)").eq("user_id", profile.id).order("earned_at", { ascending: false }).limit(10);

  let publicActivity: { id: string; excerpt: string | null; content: string; created_at: string }[] = [];
  if (profile.show_activity && !isBlocked) {
    const { data: act } = await supabase
      .from("community_posts")
      .select("id, excerpt, content, created_at")
      .eq("author_id", profile.id)
      .eq("status", "published")
      .eq("visibility", "public")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5);
    publicActivity = act ?? [];
  }

  const activeListings = activeListingsRes.data ?? [];
  const completedSales = soldListingsRes.count ?? 0;
  const reviews = (reviewsRes.data ?? []) as Array<{
    id: string;
    rating: number;
    comment: string;
    reply: string | null;
    created_at: string;
    reviewer: { display_name: string | null; deleted_at: string | null } | { display_name: string | null; deleted_at: string | null }[] | null;
  }>;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div className="site-container max-w-4xl space-y-6 py-10 md:py-14">
      {profile.cover_url ? <img src={profile.cover_url} alt="" className="h-40 w-full rounded-xl border border-outline object-cover md:h-56" /> : null}
      <Card>
        <CardContent className="space-y-3 p-6 pt-6">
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
                <h1 className="display-section text-foreground">{profile.display_name}</h1>
                {profile.is_verified && (
                  <Badge className="gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {tCommon("verified")}
                  </Badge>
                )}
              </div>
              <p className="mono-spec text-xs uppercase tracking-[0.12em] text-muted-foreground">
                {flag ? `${flag} · ` : ""}{t("memberSince", { date: joinedDate })}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-3 text-xs">
              {(profile.show_followers !== false || isOwner) && (
                <Link href={`/followers?userId=${profile.id}`} className="text-muted-foreground hover:text-steel">{followersCount ?? 0} {tNav("followersCount")}</Link>
              )}
              {(profile.show_following !== false || isOwner) && (
                <Link href={`/following?userId=${profile.id}`} className="text-muted-foreground hover:text-steel">{followingCount ?? 0} {tNav("followingCount")}</Link>
              )}
            </div>
            <ProfileActions profileName={profile.display_name || profile.username || ""} />
            {user && !isOwner && (
              <div className="ml-auto flex items-center gap-2">
                <FollowButton userId={profile.id} initialFollowing={isFollowing} />
                <BlockButton userId={profile.id} initialBlocked={isBlocked} />
                <MuteButton userId={profile.id} initialMuted={isMuted} />
                <ReportButton
                  targetType="profile"
                  targetId={profile.id}
                  labels={{ report: t("report"), reason: t("reportReason"), submitted: t("reportSubmitted"), failed: t("reportFailed") }}
                />
              </div>
            )}
          </div>
          {profile.bio && (profile.show_bio !== false || isOwner) && !isBlocked && (
            <div className="border-t border-outline pt-3">
              <BbcodeRenderer content={profile.bio} />
            </div>
          )}
        </CardContent>
      </Card>

      {(earnedBadges ?? []).length > 0 ? (
        <Card>
          <CardHeader><CardTitle className="text-base">{locale === "vi" ? "Huy hiệu" : "Badges"}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">{(earnedBadges as unknown as Array<{ id: string; badges: { badge_type?: string; criteria_en?: string; criteria_vi?: string } | null }> ?? []).map((b) => (<span key={b.id} className="rounded-full border border-outline bg-surface-raised px-3 py-1 text-xs text-foreground">{b.badges?.badge_type || "badge"} · {locale==="vi" ? (b.badges?.criteria_vi||"") : (b.badges?.criteria_en||"")}</span>))}</CardContent>
        </Card>
      ) : null}

      {profile.show_social_links && ((profile.social_links as Array<{ label: string; url: string }> | null) ?? []).length ? (
        <Card>
          <CardHeader><CardTitle className="text-base">{locale === "vi" ? "Liên kết" : "Links"}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {((profile.social_links as Array<{ label: string; url: string }> | null) ?? []).map((l, i) => (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">{l.label}</a>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("progressTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {isBlocked ? (
              <p className="text-sm text-muted-foreground">{t("progressHidden")}</p>
            ) : !profile.show_trick_progress ? (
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

      {profile.show_activity && !isBlocked ? (
        <Card>
          <CardHeader><CardTitle className="text-base">{locale === "vi" ? "Hoạt động" : "Activity"}</CardTitle></CardHeader>
          <CardContent>
            {publicActivity.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("activityEmpty")}</p>
            ) : (
              <ul className="space-y-2">
                {publicActivity.map((a) => (
                  <li key={a.id} className="text-sm">
                    <Link href={`/community/${a.id}`} className="font-medium hover:text-steel">{(a.excerpt || a.content).slice(0, 80)}</Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("listingsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {t("completedSales", { count: completedSales })}
            </p>
            {activeListings.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noActiveListings")}</p>
            ) : (
              <ul className="space-y-2">
                {activeListings.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 text-sm">
                    <Link href={`/marketplace/${l.id}`} className="truncate font-medium hover:text-steel">
                      {l.title}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {l.price != null ? `${l.price} ${l.currency || "USD"}` : tMarketplace(`type.${l.type}`)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("reviewsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {avgRating ? t("avgRating", { rating: avgRating, count: reviews.length }) : t("noReviews")}
            </p>
            {reviews.length === 0 ? null : (
              <ul className="divide-y divide-outline">
                {reviews.map((rev) => {
                  const reviewer = Array.isArray(rev.reviewer) ? rev.reviewer[0] : rev.reviewer;
                  const authorName =
                    reviewer && !reviewer.deleted_at && reviewer.display_name
                      ? reviewer.display_name
                      : "Deleted user";
                  return (
                    <li key={rev.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium">{authorName}</span>
                        <span className="text-warning" aria-label={`${rev.rating} / 5`}>
                          {"★".repeat(rev.rating)}
                          {"☆".repeat(5 - rev.rating)}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{rev.comment}</p>
                      {user && !isOwner ? (
                        <ReportButton
                          targetType="review"
                          targetId={rev.id}
                          labels={{ report: t("report"), reason: t("reportReason"), submitted: t("reportSubmitted"), failed: t("reportFailed") }}
                        />
                      ) : null}
                      {rev.reply && (
                        <p className="border-l-2 border-steel/40 pl-3 text-xs leading-relaxed text-steel">
                          {rev.reply}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


