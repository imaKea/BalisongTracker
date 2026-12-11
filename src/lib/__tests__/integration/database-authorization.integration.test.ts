import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Integration tests against a LOCAL Supabase instance only.
 *
 * These tests talk to PostgREST/Storage/Auth exactly like an attacker with
 * the public anon key + a normal user JWT would, bypassing route handlers.
 * They are gated on LOCAL_SUPABASE_* env vars so `npm test` stays green on
 * machines without a local stack; when the env vars are present (see
 * supabase/README / `supabase start`) every test runs for real and nothing
 * is mocked — RLS and triggers are exercised by the database itself.
 *
 * Setup:
 *   supabase start
 *   LOCAL_SUPABASE_URL=http://127.0.0.1:54321 \
 *   LOCAL_SUPABASE_ANON_KEY=<anon key from `supabase status`> \
 *   LOCAL_SUPABASE_SERVICE_ROLE_KEY=<service_role key> \
 *   npm test
 */

const url = process.env.LOCAL_SUPABASE_URL;
const anonKey = process.env.LOCAL_SUPABASE_ANON_KEY;
const serviceKey = process.env.LOCAL_SUPABASE_SERVICE_ROLE_KEY;

const enabled = Boolean(url && anonKey && serviceKey);

function makeClient(key: string) {
  return createClient(url!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signInClient(email: string, password: string) {
  const client = makeClient(anonKey!);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

describe.skipIf(!enabled)("DB authorization (local Supabase, direct REST)", () => {
  let admin: SupabaseClient;
  const createdUserIds: string[] = [];
  const password = "TestPass123!";
  let seller: { id: string; email: string };
  let buyer: { id: string; email: string };
  let stranger: { id: string; email: string };
  let sellerClient: SupabaseClient;
  let buyerClient: SupabaseClient;
  let strangerClient: SupabaseClient;
  let soldListingId: string;
  let activeListingId: string;
  let unconfirmedListingId: string;

  async function createUser(tag: string) {
    const email = `rls-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error ?? new Error("createUser failed");
    createdUserIds.push(data.user.id);
    const { error: profileError } = await admin
      .from("profiles")
      .update({ display_name: `rls-${tag}-${data.user.id.slice(0, 8)}` })
      .eq("id", data.user.id);
    if (profileError) throw profileError;
    return { id: data.user.id, email };
  }

  async function createListing(
    overrides: Record<string, unknown>,
  ): Promise<string> {
    const { data, error } = await admin
      .from("listings")
      .insert({
        seller_id: seller.id,
        title: "RLS test listing",
        type: "sell",
        condition: "used",
        description: "Seed listing for RLS integration tests.",
        country_code: "US",
        shipping_option: "domestic",
        contact_method: "discord",
        contact_value: "tester#0001",
        status: "active",
        expires_at: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        ...overrides,
      })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  }

  beforeAll(async () => {
    admin = makeClient(serviceKey!);
    seller = await createUser("seller");
    buyer = await createUser("buyer");
    stranger = await createUser("stranger");
    sellerClient = await signInClient(seller.email, password);
    buyerClient = await signInClient(buyer.email, password);
    strangerClient = await signInClient(stranger.email, password);

    soldListingId = await createListing({
      status: "sold",
      buyer_id: buyer.id,
      buyer_confirmed: true,
      sold_at: new Date().toISOString(),
    });
    activeListingId = await createListing({ status: "active" });
    unconfirmedListingId = await createListing({
      status: "sold",
      buyer_id: buyer.id,
      buyer_confirmed: false,
    });
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await admin.auth.admin.deleteUser(id).catch(() => undefined);
    }
  });

  it("rejects reviews for listings that were not a confirmed sale", async () => {
    const { error: activeError } = await buyerClient.from("reviews").insert({
      listing_id: activeListingId,
      reviewer_id: buyer.id,
      reviewee_id: seller.id,
      rating: 1,
      comment: "Direct REST attack on active listing",
    });
    expect(activeError).toBeTruthy();

    const { error: unconfirmedError } = await buyerClient
      .from("reviews")
      .insert({
        listing_id: unconfirmedListingId,
        reviewer_id: buyer.id,
        reviewee_id: seller.id,
        rating: 1,
        comment: "Direct REST attack on unconfirmed sale",
      });
    expect(unconfirmedError).toBeTruthy();
  });

  it("rejects reviews from non-participants and with a forged reviewee", async () => {
    const { error: strangerError } = await strangerClient
      .from("reviews")
      .insert({
        listing_id: soldListingId,
        reviewer_id: stranger.id,
        reviewee_id: seller.id,
        rating: 1,
        comment: "Third party drive-by review",
      });
    expect(strangerError).toBeTruthy();

    const { error: forgedError } = await buyerClient.from("reviews").insert({
      listing_id: soldListingId,
      reviewer_id: buyer.id,
      reviewee_id: stranger.id,
      rating: 1,
      comment: "Reviewee forged to someone else",
    });
    expect(forgedError).toBeTruthy();
  });

  it("allows a participant review for a confirmed sale exactly once", async () => {
    const { error } = await buyerClient.from("reviews").insert({
      listing_id: soldListingId,
      reviewer_id: buyer.id,
      reviewee_id: seller.id,
      rating: 5,
      comment: "Legitimate confirmed-sale review",
    });
    expect(error).toBeNull();

    const { error: dupError } = await buyerClient.from("reviews").insert({
      listing_id: soldListingId,
      reviewer_id: buyer.id,
      reviewee_id: seller.id,
      rating: 5,
      comment: "Duplicate review attempt",
    });
    expect(dupError?.code).toBe("23505");
  });

  it("lets the reviewee reply but not rewrite the review", async () => {
    const { data: review } = await admin
      .from("reviews")
      .select("id, rating")
      .eq("listing_id", soldListingId)
      .eq("reviewer_id", buyer.id)
      .single();
    expect(review).toBeTruthy();

    const { error: rewriteError } = await sellerClient
      .from("reviews")
      .update({ rating: 1, reply: null })
      .eq("id", review!.id);
    expect(rewriteError).toBeTruthy();

    const { error: replyError } = await sellerClient
      .from("reviews")
      .update({ reply: "Thanks!", replied_at: new Date().toISOString() })
      .eq("id", review!.id);
    expect(replyError).toBeNull();

    const { data: after } = await admin
      .from("reviews")
      .select("rating, reply")
      .eq("id", review!.id)
      .single();
    expect(after?.rating).toBe(5);
    expect(after?.reply).toBe("Thanks!");
  });

  it("deletes only the owner's notifications", async () => {
    const { data: mine } = await admin
      .from("notifications")
      .insert({
        user_id: buyer.id,
        type: "test",
        title_en: "Mine",
        title_vi: "Của tôi",
      })
      .select("id")
      .single();
    const { data: theirs } = await admin
      .from("notifications")
      .insert({
        user_id: seller.id,
        type: "test",
        title_en: "Theirs",
        title_vi: "Của họ",
      })
      .select("id")
      .single();
    expect(mine && theirs).toBeTruthy();

    const { error: deleteError } = await buyerClient
      .from("notifications")
      .delete()
      .eq("id", mine!.id);
    expect(deleteError).toBeNull();
    const { data: mineAfter } = await admin
      .from("notifications")
      .select("id")
      .eq("id", mine!.id);
    expect(mineAfter).toHaveLength(0);

    // Deleting someone else's notification must leave the row untouched
    // (PostgREST returns success with 0 rows when RLS filters it out).
    await buyerClient.from("notifications").delete().eq("id", theirs!.id);
    const { data: theirsAfter } = await admin
      .from("notifications")
      .select("id")
      .eq("id", theirs!.id);
    expect(theirsAfter).toHaveLength(1);
  });

  it("blocks self-service edits of sensitive profile columns but allows normal edits", async () => {
    const { error: ageError } = await buyerClient
      .from("profiles")
      .update({ is_18_plus: true })
      .eq("id", buyer.id);
    expect(ageError).toBeTruthy();

    const { error: termsError } = await buyerClient
      .from("profiles")
      .update({ accepted_terms_at: new Date().toISOString() })
      .eq("id", buyer.id);
    expect(termsError).toBeTruthy();

    const { error: deletedError } = await buyerClient
      .from("profiles")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", buyer.id);
    expect(deletedError).toBeTruthy();

    const { data: profile } = await admin
      .from("profiles")
      .select("is_18_plus, accepted_terms_at, deleted_at")
      .eq("id", buyer.id)
      .single();
    expect(profile?.is_18_plus).toBe(false);
    expect(profile?.accepted_terms_at).toBeNull();
    expect(profile?.deleted_at).toBeNull();

    // The server-side (service_role) path used by onboarding still works.
    const { error: serviceError } = await admin
      .from("profiles")
      .update({
        is_18_plus: true,
        accepted_terms_at: new Date().toISOString(),
      })
      .eq("id", buyer.id);
    expect(serviceError).toBeNull();

    const { error: bioError } = await buyerClient
      .from("profiles")
      .update({ bio: "Direct REST bio edit" })
      .eq("id", buyer.id);
    expect(bioError).toBeNull();
  });

  it("blocks unauthorized community post status/column changes", async () => {
    const { error: hiddenInsertError } = await buyerClient
      .from("community_posts")
      .insert({
        author_id: buyer.id,
        content: "Trying to insert as hidden",
        status: "hidden",
      });
    expect(hiddenInsertError).toBeTruthy();

    // A moderator hides the post (service_role simulates the mod path).
    const { data: post } = await buyerClient
      .from("community_posts")
      .insert({
        author_id: buyer.id,
        content: "A normal post",
        status: "published",
      })
      .select("id")
      .single();
    expect(post).toBeTruthy();
    const { error: hideError } = await admin
      .from("community_posts")
      .update({ status: "hidden" })
      .eq("id", post!.id);
    expect(hideError).toBeNull();

    const { error: unhideError } = await buyerClient
      .from("community_posts")
      .update({ status: "published" })
      .eq("id", post!.id);
    expect(unhideError).toBeTruthy();

    const { error: reassignError } = await buyerClient
      .from("community_posts")
      .update({ author_id: seller.id })
      .eq("id", post!.id);
    expect(reassignError).toBeTruthy();

    const { data: after } = await admin
      .from("community_posts")
      .select("status, author_id")
      .eq("id", post!.id)
      .single();
    expect(after?.status).toBe("hidden");
    expect(after?.author_id).toBe(buyer.id);
  });

  it("allows the author to publish their own draft", async () => {
    const { data: draft } = await buyerClient
      .from("community_posts")
      .insert({
        author_id: buyer.id,
        content: "Draft post",
        status: "draft",
      })
      .select("id")
      .single();
    expect(draft).toBeTruthy();

    const { error } = await buyerClient
      .from("community_posts")
      .update({ status: "published", content: "Draft post, now live" })
      .eq("id", draft!.id);
    expect(error).toBeNull();
  });

  it("blocks sellers from faking buyer confirmation on their own listing", async () => {
    const { error: confirmError } = await sellerClient
      .from("listings")
      .update({ buyer_id: buyer.id, buyer_confirmed: true, status: "sold" })
      .eq("id", activeListingId);
    expect(confirmError).toBeTruthy();

    const { data: listing } = await admin
      .from("listings")
      .select("buyer_id, buyer_confirmed, status")
      .eq("id", activeListingId)
      .single();
    expect(listing?.buyer_id).toBeNull();
    expect(listing?.buyer_confirmed).toBe(false);
    expect(listing?.status).toBe("active");
  });

  it("blocks comments on non-published posts and comment column rewrites", async () => {
    const { error: draftCommentError } = await sellerClient
      .from("comments")
      .insert({
        post_id: activeListingId, // not a post at all
        author_id: seller.id,
        content: "Should fail FK/RLS",
      });
    expect(draftCommentError).toBeTruthy();

    const { data: draftPost } = await buyerClient
      .from("community_posts")
      .insert({
        author_id: buyer.id,
        content: "Draft for comment test",
        status: "draft",
      })
      .select("id")
      .single();
    const { error: onDraftError } = await sellerClient.from("comments").insert({
      post_id: draftPost!.id,
      author_id: seller.id,
      content: "Commenting on a draft",
    });
    expect(onDraftError).toBeTruthy();

    const { data: livePost } = await buyerClient
      .from("community_posts")
      .insert({
        author_id: buyer.id,
        content: "Live post for comment test",
        status: "published",
      })
      .select("id")
      .single();
    const { data: comment, error: commentError } = await sellerClient
      .from("comments")
      .insert({
        post_id: livePost!.id,
        author_id: seller.id,
        content: "Legit comment",
      })
      .select("id")
      .single();
    expect(commentError).toBeNull();

    const { error: moveError } = await sellerClient
      .from("comments")
      .update({ post_id: draftPost!.id })
      .eq("id", comment!.id);
    expect(moveError).toBeTruthy();
  });

  it("blocks forged moderation state on reports, appeals and account requests", async () => {
    const { error: reportError } = await buyerClient.from("reports").insert({
      reporter_id: buyer.id,
      target_type: "listing",
      target_id: activeListingId,
      reason: "Forged resolved report",
      status: "resolved",
      internal_notes: "self-approved",
    });
    expect(reportError).toBeTruthy();

    const { error: appealError } = await buyerClient.from("appeals").insert({
      user_id: buyer.id,
      reason: "Forged approved appeal",
      status: "approved",
    });
    expect(appealError).toBeTruthy();

    const { error: requestError } = await buyerClient
      .from("account_requests")
      .insert({
        user_id: buyer.id,
        kind: "export",
        status: "completed",
        download_path: "buyer/forged.json",
      });
    expect(requestError).toBeTruthy();
  });
});
