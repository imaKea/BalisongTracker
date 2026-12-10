import { z } from "zod";

export const createListingSchema = z
  .object({
    title: z.string().trim().min(4).max(140),
    type: z.enum(["sell", "buy", "trade"]),
    balisongId: z.string().uuid().optional().or(z.literal("")),
    customItemName: z.string().trim().max(140).optional().or(z.literal("")),
    condition: z.enum(["new", "like_new", "used", "for_parts"]),
    isClone: z.boolean(),
    price: z.number().nonnegative().nullable().optional(),
    currency: z.string().trim().max(10).default("USD"),
    description: z.string().trim().min(10).max(4000),
    shippingOption: z.enum(["local_only", "domestic", "international"]),
    contactMethod: z.enum(["discord", "telegram", "email", "messenger"]),
    contactValue: z.string().trim().min(2).max(160),
    confirmRules: z.boolean().refine((v) => v === true, "confirmRulesRequired"),
  })
  .refine((d) => Boolean(d.balisongId || d.customItemName), {
    message: "itemRequired",
  });

export const reviewSchema = z.object({
  listingId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1500),
});

export const reportSchema = z.object({
  targetType: z.enum(["listing", "review", "profile", "trick"]),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(3).max(200),
  details: z.string().trim().max(2000).optional().default(""),
});

export function isAccountOldEnoughForPosting(
  createdAtIso: string,
  delayDays: number,
  nowMs: number = Date.now()
): boolean {
  if (delayDays <= 0) return true;
  const createdMs = new Date(createdAtIso).getTime();
  const requiredMs = delayDays * 24 * 60 * 60 * 1000;
  return nowMs - createdMs >= requiredMs;
}

export function findBlockedKeyword(
  text: string,
  keywords: string[]
): string | null {
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    const clean = kw.trim().toLowerCase();
    if (clean && lower.includes(clean)) {
      return kw;
    }
  }
  return null;
}

export function canLeaveReview(params: {
  listingStatus: string;
  sellerId: string;
  buyerId: string | null;
  buyerConfirmed: boolean;
  currentUserId: string;
}): boolean {
  if (
    params.listingStatus !== "sold" ||
    !params.buyerId ||
    !params.buyerConfirmed
  ) {
    return false;
  }
  return (
    params.currentUserId === params.sellerId ||
    params.currentUserId === params.buyerId
  );
}
