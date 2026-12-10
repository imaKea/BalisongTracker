import { describe, it, expect } from "vitest";
import {
  ensureUniqueSlug,
  generateSlug,
  normalizeYoutubeUrl,
  normalizeVideoUrl,
} from "@/lib/import/normalize";
import {
  detectHeaderRowIndex,
  fillDownMergedColumn,
  parseCsvMatrix,
} from "@/lib/import/parser";
import {
  autoMapHeaders,
  detectCircularPrerequisites,
  mapCategoryValue,
} from "@/lib/import/mapper";
import { validateAndPreviewRows } from "@/lib/import/validator";

describe("Google Sheets Trick Import pure logic", () => {
  it("handles CSV BOM, quotes, newlines, and Vietnamese diacritics", () => {
    const csv =
      '\uFEFF"Tên trick","Cấp độ","Mô tả"\n"Mở cơ bản","Cơ bản","Dòng 1,\ndòng 2"';
    const matrix = parseCsvMatrix(csv);
    expect(matrix).toHaveLength(2);
    expect(matrix[0][0]).toBe("Tên trick");
    expect(matrix[1][2]).toContain("Dòng 1");
  });

  it("auto-detects header row when preceded by title rows", () => {
    const matrix = [
      ["Balisong Tracker", "", ""],
      ["Updated 2026", "", ""],
      ["Trick Name", "Category", "YouTube"],
      ["Zen Rollover", "Intermediate", "https://youtu.be/dQw4w9WgXcQ"],
    ];
    expect(detectHeaderRowIndex(matrix)).toBe(2);
  });

  it("maps English and Vietnamese header aliases", () => {
    const mapping = autoMapHeaders([
      "Tên trick",
      "Độ khó",
      "Video hướng dẫn",
      "Tác giả",
    ]);
    expect(mapping[0]).toBe("name_en");
    expect(mapping[1]).toBe("category");
    expect(mapping[2]).toBe("video_url");
    expect(mapping[3]).toBe("video_credit");
  });

  it("fills down merged category cells", () => {
    const rows = [
      ["Basic Open", "Basic"],
      ["Double Rollout", ""],
      ["Zen Rollover", "Intermediate"],
    ];
    const filled = fillDownMergedColumn(rows, 1);
    expect(filled[1][1]).toBe("Basic");
    expect(filled[2][1]).toBe("Intermediate");
  });

  it("normalizes YouTube URLs and flags invalid ones", () => {
    expect(normalizeYoutubeUrl("https://youtu.be/dQw4w9WgXcQ").url).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    );
    expect(normalizeYoutubeUrl("https://example.com/video").warning).toBeTruthy();
  });

  it("normalizes supported multi-platform video URLs and rejects unsupported domains", () => {
    expect(normalizeVideoUrl("https://www.instagram.com/reel/abc123/")).toMatchObject({
      platform: "instagram",
      url: "https://www.instagram.com/reel/abc123/",
      warning: null,
    });
    expect(normalizeVideoUrl("https://www.tiktok.com/@user/video/1234567890").platform).toBe("tiktok");
    expect(normalizeVideoUrl("https://www.facebook.com/watch/?v=1234567890").platform).toBe("facebook");
    expect(normalizeVideoUrl("https://x.com/user/status/1234567890123456789").platform).toBe("x");
    expect(normalizeVideoUrl("https://evil.example.com/video/1").warning).toBeTruthy();
  });

  it("generates clean ASCII slugs and ensures uniqueness", () => {
    const used = new Set<string>();
    const s1 = ensureUniqueSlug(generateSlug("Mở cơ bản"), used);
    const s2 = ensureUniqueSlug(generateSlug("Mở cơ bản"), used);
    expect(s1).toBe("mo-co-ban");
    expect(s2).toBe("mo-co-ban-2");
  });

  it("maps category values and detects circular prerequisites", () => {
    expect(mapCategoryValue("Cơ bản")).toBe("basic");
    expect(mapCategoryValue("Kỹ thuật")).toBe("tech");

    const edges = new Map<string, string[]>([
      ["a", ["b"]],
      ["b", ["a"]],
    ]);
    expect(detectCircularPrerequisites(edges).length).toBeGreaterThan(0);
  });

  it("detects duplicates in sheet and existing tricks in preview", () => {
    const rows = [
      ["Basic Open", "Basic"],
      ["Basic Open", "Basic"],
      ["New Trick", "Tech"],
    ];
    const preview = validateAndPreviewRows({
      rows,
      tabName: "Beginner",
      mapping: { 0: "name_en", 1: "category" },
      tabCategoryOverride: null,
      customCategoryMap: {},
      existingTricks: [
        {
          id: "11111111-1111-1111-1111-111111111111",
          slug: "basic-open",
          name_en: "Basic Open",
          name_vi: "Basic Open",
          external_id: null,
        },
      ],
      options: {
        mode: "update_non_empty",
        resultStatus: "pending",
        copyMissingTranslation: true,
        sortOrderMode: "sheet",
        autoCreateMissingPrereqs: false,
      },
    });
    expect(preview[0].status).toBe("update");
    expect(preview[1].status).toBe("duplicate_in_sheet");
    expect(preview[2].status).toBe("new");
  });
});
