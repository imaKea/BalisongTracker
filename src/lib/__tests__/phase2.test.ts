import { describe, it, expect } from "vitest";
import { extractYoutubeId, toYoutubeNocookieEmbedUrl } from "@/lib/youtube";
import {
  trickProgressSchema,
  suggestTrickSchema,
  updateAccountProfileSchema,
} from "@/lib/validations/phase2";

describe("YouTube privacy-friendly embed helper", () => {
  it("extracts ID from watch, short, and youtu.be URLs", () => {
    expect(extractYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ"
    );
    expect(extractYoutubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYoutubeId("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ"
    );
    expect(toYoutubeNocookieEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
    );
    expect(toYoutubeNocookieEmbedUrl("not-a-url")).toBeNull();
  });
});

describe("Phase 2 Zod schemas", () => {
  it("validates trick progress statuses", () => {
    expect(trickProgressSchema.safeParse({ status: "landed" }).success).toBe(true);
    expect(trickProgressSchema.safeParse({ status: "mastered" }).success).toBe(true);
    expect(trickProgressSchema.safeParse({ status: "invalid" }).success).toBe(false);
  });

  it("validates trick suggestion payload", () => {
    expect(
      suggestTrickSchema.safeParse({
        nameEn: "Chaplin",
        nameVi: "Chaplin",
        category: "intermediate",
      }).success
    ).toBe(true);
    expect(
      suggestTrickSchema.safeParse({
        nameEn: "A",
        nameVi: "A",
        category: "invalid",
      }).success
    ).toBe(false);
  });

  it("validates account profile update", () => {
    expect(
      updateAccountProfileSchema.safeParse({
        displayName: "Flipper_VN",
        countryCode: "VN",
        preferredLanguage: "vi",
        bio: "Learning basic rollovers",
        showCollection: true,
        showTrickProgress: true,
      }).success
    ).toBe(true);
  });
});
