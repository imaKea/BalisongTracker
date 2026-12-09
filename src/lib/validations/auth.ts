import { z } from "zod";
import { COUNTRY_CODES } from "@/lib/countries";

const passwordSchema = z
  .string()
  .min(8, "passwordTooShort")
  .max(72, "passwordTooLong");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("invalidEmail"),
  password: z.string().min(1, "invalidCredentials").max(72),
});

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("invalidEmail"),
  password: passwordSchema,
});

export const onboardingSchema = z.object({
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
  confirmAgeAndTerms: z
    .boolean()
    .refine((val) => val === true, "termsRequired"),
});

export const takedownSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(4000),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type TakedownInput = z.infer<typeof takedownSchema>;
