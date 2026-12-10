import { describe, it, expect } from "vitest";
import { extractYoutubeId, toYoutubeNocookieEmbedUrl } from "@/lib/youtube";
import { parseVideoUrl } from "@/lib/video";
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

describe("Multi-platform video parser", () => {
  it("accepts supported platforms and rejects unsupported domains", () => {
    expect(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.platform).toBe("youtube");
    expect(parseVideoUrl("https://www.instagram.com/reel/abc123/")?.platform).toBe("instagram");
    expect(parseVideoUrl("https://www.tiktok.com/@user/video/1234567890")?.platform).toBe("tiktok");
    expect(parseVideoUrl("https://fb.watch/abc123/")?.platform).toBe("facebook");
    expect(parseVideoUrl("https://x.com/user/status/1234567890123456789")?.platform).toBe("x");
    expect(parseVideoUrl("https://example.com/watch?v=bad")).toBeNull();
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
        nameEn: "Chaplin",
        nameVi: "Chaplin",
        category: "intermediate",
        videoUrl: "https://www.instagram.com/reel/abc123/",
      }).success
    ).toBe(true);
    expect(
      suggestTrickSchema.safeParse({
        nameEn: "Chaplin",
        nameVi: "Chaplin",
        category: "intermediate",
        youtubeUrl: "https://example.com/not-allowed",
      }).success
    ).toBe(false);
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
