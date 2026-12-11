import { z } from "zod";

const visibilitySchema = z.enum(["public", "followers", "private"]);

export const createCommunityPostSchema = z.object({
  content: z.string().trim().min(1, "contentRequired").max(5000, "contentTooLong"),
  excerpt: z.string().trim().max(500).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  visibility: visibilitySchema.optional(),
  status: z.enum(["published", "draft"]).optional(),
  image_url: z.string().trim().max(2048).optional(),
});
export type CreateCommunityPostInput = z.infer<typeof createCommunityPostSchema>;

export const updateCommunityPostSchema = z.object({
  id: z.string().uuid("missingFields"),
  content: z.string().trim().min(1, "contentRequired").max(5000, "contentTooLong"),
  category: z.string().trim().min(1).max(60).optional(),
  visibility: visibilitySchema.optional(),
  // Authors may only move between draft and published. Moderation states
  // (hidden) are rejected here and again by the database trigger.
  status: z.enum(["published", "draft"]).optional(),
});
export type UpdateCommunityPostInput = z.infer<typeof updateCommunityPostSchema>;
