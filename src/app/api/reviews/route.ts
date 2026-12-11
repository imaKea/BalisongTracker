import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { canLeaveReview, reviewSchema } from "@/lib/validations/phase4";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/utils";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`review_create:${user.id}`, 10, 3600);
  if (!rl.allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const body = await request.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { listingId, rating, comment } = parsed.data;
  const { data: listing } = await supabase
    .from("listings")
    .select("id, status, seller_id, buyer_id, buyer_confirmed, deleted_at")
    .eq("id", listingId)
    .maybeSingle();

  if (
    !listing ||
    listing.deleted_at ||
    !canLeaveReview({
      listingStatus: listing.status,
      sellerId: listing.seller_id,
      buyerId: listing.buyer_id,
      buyerConfirmed: listing.buyer_confirmed,
      currentUserId: user.id,
    })
  ) {
    return NextResponse.json({ error: "notEligible" }, { status: 403 });
  }

  const revieweeId =
    user.id === listing.seller_id ? listing.buyer_id : listing.seller_id;

  const { error } = await supabase.from("reviews").insert({
    listing_id: listingId,
    reviewer_id: user.id,
    reviewee_id: revieweeId,
    rating,
    comment: sanitizeText(comment),
  });

  if (error) {
    // 409 only for a genuine duplicate (unique violation on
    // listing+reviewer); anything else (e.g. an RLS rejection because the
    // sale state changed mid-request) is a 403, and the detail stays
    // server-side.
    if (error.code === "23505") {
      return NextResponse.json({ error: "alreadyReviewed" }, { status: 409 });
    }
    console.error("[REVIEWS] insert failed:", error.message, { code: error.code });
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}

const replySchema = z.object({
  reviewId: z.string().uuid(),
  reply: z.string().trim().min(2).max(1000),
});

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("reviews")
    .update({
      reply: sanitizeText(parsed.data.reply),
      replied_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.reviewId)
    .eq("reviewee_id", user.id)
    .is("reply", null)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "failed" }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
