import { describe, it, expect } from "vitest";
import { needsOnboarding, canAccessAdmin } from "@/lib/auth/session";
import {
  loginSchema,
  onboardingSchema,
  registerSchema,
} from "@/lib/validations/auth";

describe("auth gating & onboarding", () => {
  it("requires onboarding when profile is null or incomplete", () => {
    expect(needsOnboarding(null)).toBe(true);
    expect(
      needsOnboarding({
        display_name: null,
        is_18_plus: false,
        accepted_terms_at: null,
      })
    ).toBe(true);
    expect(
      needsOnboarding({
        display_name: "Flipper",
        is_18_plus: false,
        accepted_terms_at: "2026-01-01T00:00:00Z",
      })
    ).toBe(true);
  });

  it("allows access when onboarding is complete", () => {
    expect(
      needsOnboarding({
        display_name: "FlipperVN",
        is_18_plus: true,
        accepted_terms_at: "2026-01-01T00:00:00Z",
      })
    ).toBe(false);
  });

  it("restricts admin access to active moderators and admins", () => {
    expect(canAccessAdmin(null)).toBe(false);
    expect(
      canAccessAdmin({ role: "user", is_banned: false, deleted_at: null })
    ).toBe(false);
    expect(
      canAccessAdmin({ role: "admin", is_banned: true, deleted_at: null })
    ).toBe(false);
    expect(
      canAccessAdmin({
        role: "moderator",
        is_banned: false,
        deleted_at: "2026-01-01T00:00:00Z",
      })
    ).toBe(false);
    expect(
      canAccessAdmin({ role: "moderator", is_banned: false, deleted_at: null })
    ).toBe(true);
    expect(
      canAccessAdmin({ role: "admin", is_banned: false, deleted_at: null })
    ).toBe(true);
  });

  it("validates onboarding 18+ confirmation and display name", () => {
    const missingTerms = onboardingSchema.safeParse({
      displayName: "Flipper_01",
      countryCode: "VN",
      preferredLanguage: "vi",
      confirmAgeAndTerms: false,
    });
    expect(missingTerms.success).toBe(false);

    const valid = onboardingSchema.safeParse({
      displayName: "Flipper_01",
      countryCode: "VN",
      preferredLanguage: "vi",
      confirmAgeAndTerms: true,
    });
    expect(valid.success).toBe(true);
  });

  it("validates email + password credentials", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "secret123" }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "" }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ email: "a@b.com", password: "short" }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ email: "a@b.com", password: "longenough" })
        .success
    ).toBe(true);
  });
});
