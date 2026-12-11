import { z } from "zod";
import { COUNTRY_CODES } from "@/lib/countries";
import { parseVideoUrl } from "@/lib/video";

export const trickProgressSchema = z.object({
  status: z.enum([
    "not_started",
    "want_to_learn",
    "practicing",
    "landed",
    "mastered",
  ]),
});

const videoUrlField = z
  .string()
  .trim()
  .max(500)
  .optional()
  .or(z.literal(""))
  .refine((val) => !val || Boolean(parseVideoUrl(val)), "invalidVideoUrl");

export const suggestTrickSchema = z.object({
  nameEn: z.string().trim().min(2).max(120),
  nameVi: z.string().trim().min(2).max(120),
  category: z.enum(["basic", "intermediate", "advanced", "tech"]),
  descriptionEn: z.string().trim().max(2000).optional().default(""),
  descriptionVi: z.string().trim().max(2000).optional().default(""),
  // `youtubeUrl` kept for backward compat; `videoUrl` is the generic field.
  youtubeUrl: videoUrlField,
  videoUrl: videoUrlField,
  videoCreditName: z.string().trim().max(120).optional().or(z.literal("")),
  videoCreditUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal("")),
});

export const updateAccountProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{3,24}$/, "nameRequired"),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((val) => COUNTRY_CODES.has(val), "countryRequired"),
  preferredLanguage: z.enum(["en", "vi"]),
  bio: z.string().trim().max(3000).optional().default(""),
  showCollection: z.boolean(),
  showTrickProgress: z.boolean(),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{3,24}$/, "usernameRequired")
    .optional()
    .default(""),
  showBio: z.boolean().optional(),
  showCountry: z.boolean().optional(),
  showActivity: z.boolean().optional(),
  showFollowers: z.boolean().optional(),
  showFollowing: z.boolean().optional(),
  socialLinks: z.array(z.object({
    label: z.string().trim().max(40),
    url: z.string().trim().url().max(300),
  })).max(5).optional().default([]),
  coverUrl: z.string().trim().url().max(500).optional().or(z.literal("")),
  showSocialLinks: z.boolean().optional(),
});

export const adminTrickSchema = suggestTrickSchema.extend({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(120),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  status: z.enum(["published", "pending", "rejected", "hidden"]).default("published"),
  prerequisiteIds: z.array(z.string().uuid()).optional().default([]),
  relatedIds: z.array(z.string().uuid()).optional().default([]),
});

export const adminBrandSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(100),
  websiteUrl: z.string().trim().max(300).optional().or(z.literal("")),
});

export const adminBalisongSchema = z.object({
  brandId: z.string().uuid(),
  name: z.string().trim().min(2).max(140),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(140),
  handleType: z.enum(["channel", "sandwich"]),
  pivotType: z
    .enum(["bushing", "washer", "bearing", "other"])
    .nullable()
    .optional(),
  materials: z.string().trim().max(200).optional().or(z.literal("")),
  approxPrice: z.number().nonnegative().nullable().optional(),
  currency: z.string().trim().max(10).default("USD"),
  descriptionEn: z.string().trim().max(3000).optional().or(z.literal("")),
  descriptionVi: z.string().trim().max(3000).optional().or(z.literal("")),
  officialStoreUrl: z.string().trim().max(300).optional().or(z.literal("")),
  sourceCreditText: z.string().trim().max(200).optional().or(z.literal("")),
  sourceCreditUrl: z.string().trim().max(300).optional().or(z.literal("")),
  isClone: z.boolean().default(false),
  cloneOfText: z.string().trim().max(140).optional().or(z.literal("")),
  status: z.enum(["published", "hidden"]).default("published"),
});
