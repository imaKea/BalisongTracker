import { describe, it, expect } from "vitest";
import {
  canLeaveReview,
  createListingSchema,
  findBlockedKeyword,
  isAccountOldEnoughForPosting,
} from "@/lib/validations/phase4";

describe("Phase 4 marketplace & review eligibility", () => {
  it("enforces new-account posting delay", () => {
    const now = Date.parse("2026-12-08T10:00:00Z");
    const oneDayAgo = "2026-12-07T10:00:00Z";
    const fourDaysAgo = "2026-12-04T10:00:00Z";

    expect(isAccountOldEnoughForPosting(oneDayAgo, 3, now)).toBe(false);
    expect(isAccountOldEnoughForPosting(fourDaysAgo, 3, now)).toBe(true);
    expect(isAccountOldEnoughForPosting(oneDayAgo, 0, now)).toBe(true);
  });

  it("detects blocked keywords case-insensitively", () => {
    expect(
      findBlockedKeyword("Selling a switchblade trainer", ["switchblade", "scam"])
    ).toBe("switchblade");
    expect(
      findBlockedKeyword("Selling a Squidtrainer V4", ["switchblade", "scam"])
    ).toBeNull();
  });

  it("enforces review eligibility only for sold listings with buyer_id", () => {
    expect(
      canLeaveReview({
        listingStatus: "active",
        sellerId: "s1",
        buyerId: "b1",
        buyerConfirmed: false,
        currentUserId: "b1",
      })
    ).toBe(false);

    expect(
      canLeaveReview({
        listingStatus: "sold",
        sellerId: "s1",
        buyerId: null,
        buyerConfirmed: false,
        currentUserId: "s1",
      })
    ).toBe(false);

    expect(
      canLeaveReview({
        listingStatus: "sold",
        sellerId: "s1",
        buyerId: "b1",
        buyerConfirmed: true,
        currentUserId: "other",
      })
    ).toBe(false);

    expect(
      canLeaveReview({
        listingStatus: "sold",
        sellerId: "s1",
        buyerId: "b1",
        buyerConfirmed: true,
        currentUserId: "b1",
      })
    ).toBe(true);
  });

  it("validates listing creation schema", () => {
    expect(
      createListingSchema.safeParse({
        title: "WTS Squidtrainer V4",
        type: "sell",
        customItemName: "Squidtrainer V4",
        condition: "like_new",
        isClone: false,
        price: 150,
        currency: "USD",
        description: "Mint condition, includes box and extra hardware.",
        shippingOption: "domestic",
        contactMethod: "discord",
        contactValue: "flipper#1234",
        confirmRules: true,
      }).success
    ).toBe(true);
  });
});
