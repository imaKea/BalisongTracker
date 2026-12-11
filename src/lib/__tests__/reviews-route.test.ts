import { beforeEach, describe, expect, it, vi } from "vitest";

const SELLER = "33333333-3333-4333-8333-333333333333";
const BUYER = "44444444-4444-4444-8444-444444444444";
const LISTING = "55555555-5555-4555-8555-555555555555";

const state = {
  insertError: null as { code?: string; message: string } | null,
};

function builder(result: () => Promise<unknown>) {
  const b: Record<string, unknown> = {
    select: () => b,
    eq: () => b,
    insert: () => b,
    maybeSingle: result,
    single: result,
    // The route awaits the insert builder directly.
    then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) =>
      result().then(resolve, reject),
  };
  return b;
}

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: BUYER, email: "b@example.test" } } }),
    },
    from: (table: string) => {
      if (table === "listings") {
        return builder(async () => ({
          data: {
            id: LISTING,
            status: "sold",
            seller_id: SELLER,
            buyer_id: BUYER,
            buyer_confirmed: true,
            deleted_at: null,
          },
          error: null,
        }));
      }
      if (table === "reviews") {
        // The pre-insert duplicate-check select ignores errors (data null),
        // so arming one error value drives both the check and the insert.
        return builder(async () => ({ data: null, error: state.insertError }));
      }
      return builder(async () => ({ data: null, error: null }));
    },
  }),
  createAdminSupabaseClient: () => null,
}));

import { POST } from "@/app/api/reviews/route";

function reviewRequest() {
  return new Request("http://test/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      listingId: LISTING,
      rating: 5,
      comment: "Great seller",
    }),
  });
}

describe("reviews POST error mapping", () => {
  beforeEach(() => {
    state.insertError = null;
  });

  it("returns 409 for a unique violation (23505)", async () => {
    state.insertError = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "reviews_listing_reviewer_unique"',
    };
    const res = await POST(reviewRequest());
    expect(res.status).toBe(409);
  });

  it("does not return 409 for non-unique errors (e.g. RLS violation)", async () => {
    state.insertError = {
      code: "42501",
      message: "new row violates row-level security policy for table \"reviews\"",
    };
    const res = await POST(reviewRequest());
    expect(res.status).toBe(403);
  });
});
