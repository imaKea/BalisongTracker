import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { canLeaveReview } from "@/lib/validations/phase4";
import { countryCodeToFlag } from "@/lib/utils";
import { BalisongGallery } from "@/components/balisongs/BalisongGallery";
import { ListingActionsClient } from "@/components/marketplace/ListingActionsClient";
import { ReviewReplyForm } from "@/components/marketplace/ReviewReplyForm";
import { ReportButton } from "@/components/shared/ReportButton";
import { CollapsibleDescription } from "@/components/content/CollapsibleDescription";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, AlertTriangle, ShieldCheck } from "lucide-react";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("marketplace");

  const supabase = await createServerSupabaseClient();
  if (!supabase) notFound();

  const { data: listing } = await supabase
    .from("listings")
    .select(
      "*, seller:profiles!listings_seller_id_fkey(id, display_name, is_verified, country_code), images:listing_images(id, url, sort_order)"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!listing) notFound();

  const seller = Array.isArray(listing.seller)
    ? listing.seller[0]
    : listing.seller;
  const images = [...(Array.isArray(listing.images) ? listing.images : [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  const { userId } = await getCurrentUserAndProfile();
  const isOwner = Boolean(userId && userId === listing.seller_id);
  const eligibleToReview = Boolean(
    userId &&
      canLeaveReview({
        listingStatus: listing.status,
        sellerId: listing.seller_id,
        buyerId: listing.buyer_id,
        buyerConfirmed: listing.buyer_confirmed,
        currentUserId: userId,
      })
  );

  const { data: reviews } = await supabase
    .from("reviews")
    .select(
      "id, rating, comment, reply, created_at, reviewee_id, reviewer:profiles!reviews_reviewer_id_fkey(display_name, deleted_at)"
    )
    .eq("listing_id", listing.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const flag = countryCodeToFlag(listing.country_code);

  return (
    <div className="site-container max-w-5xl space-y-6 py-10 md:py-14">
      <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-xs leading-relaxed text-warning sm:text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{t("warningBanner")}</p>
      </div>

      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-steel"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("backToMarket")}
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <BalisongGallery images={images} alt={listing.title} />

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="uppercase">{t(`types.${listing.type}`)}</Badge>
            {listing.is_clone && <Badge variant="danger">CLONE</Badge>}
            <Badge variant="secondary">
              {t(`conditions.${listing.condition}`)}
            </Badge>
            <Badge variant="secondary">
              {t(`shipping.${listing.shipping_option}`)}
            </Badge>
            {listing.status !== "active" && (
              <Badge variant="warning" className="uppercase">
                {listing.status}
              </Badge>
            )}
          </div>

          <h1 className="display-section text-foreground">{listing.title}</h1>

          {listing.price !== null && (
            <p className="mono-spec text-2xl font-semibold text-steel">
              {listing.price} {listing.currency || "USD"}
            </p>
          )}

          <div className="space-y-2 rounded-xl border border-outline bg-surface-raised p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Seller:</span>
              {seller?.display_name ? (
                <Link
                  href={`/u/${encodeURIComponent(seller.display_name)}`}
                  className="inline-flex items-center gap-1.5 font-medium hover:text-steel"
                >
                  {flag} {seller.display_name}
                  {seller.is_verified && (
                    <ShieldCheck className="h-4 w-4 text-steel" />
                  )}
                </Link>
              ) : (
                <span>{flag} User</span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("contactSeller")}:</span>
              <span className="font-mono text-xs">
                {listing.contact_method}: {listing.contact_value}
              </span>
            </div>
          </div>

          <ReportButton
            targetType="listing"
            targetId={listing.id}
            isAuthenticated={Boolean(userId)}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("description")}</CardTitle>
        </CardHeader>
        <CardContent>
          <CollapsibleDescription
            content={listing.description}
            className="text-sm sm:text-base text-muted-foreground"
          />
        </CardContent>
      </Card>

      <ListingActionsClient
        listingId={listing.id}
        isOwner={isOwner}
        isBuyer={Boolean(userId && userId === listing.buyer_id)}
        hasBuyer={Boolean(listing.buyer_id)}
        buyerConfirmed={listing.buyer_confirmed}
        status={listing.status}
        canReview={eligibleToReview}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("reviews.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          {!reviews || reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("reviews.noReviews")}
            </p>
          ) : (
            <ul className="divide-y divide-outline">
              {reviews.map((rev) => {
                const reviewer = Array.isArray(rev.reviewer)
                  ? rev.reviewer[0]
                  : rev.reviewer;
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
                    {rev.reply && (
                      <p className="border-l-2 border-steel/40 pl-3 text-xs leading-relaxed text-steel">
                        {t("reviews.replyLabel")}: {rev.reply}
                      </p>
                    )}
                    {!rev.reply && userId && rev.reviewee_id === userId && (
                      <ReviewReplyForm reviewId={rev.id} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
