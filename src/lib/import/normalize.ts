import { parseVideoUrl } from "@/lib/video";

export function removeDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function cleanCellText(input: unknown, maxLength = 5000): string {
  if (input === null || input === undefined) return "";
  const raw = String(input)
    .normalize("NFC")
    .replace(/[\u200B-\u200D\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return raw.slice(0, maxLength);
}

export function normalizeForMatch(input: string): string {
  return removeDiacritics(cleanCellText(input)).toLowerCase();
}

export function generateSlug(name: string): string {
  const ascii = removeDiacritics(cleanCellText(name, 120))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii || "trick";
}

export function ensureUniqueSlug(
  baseSlug: string,
  usedSlugs: Set<string>
): string {
  if (!usedSlugs.has(baseSlug)) {
    usedSlugs.add(baseSlug);
    return baseSlug;
  }
  let counter = 2;
  while (usedSlugs.has(`${baseSlug}-${counter}`)) {
    counter++;
  }
  const unique = `${baseSlug}-${counter}`;
  usedSlugs.add(unique);
  return unique;
}

export function normalizeVideoUrl(raw?: string | null): {
  url: string | null;
  platform: "youtube" | "instagram" | "tiktok" | "facebook" | "x" | null;
  embedUrl: string | null;
  warning: string | null;
} {
  const cleaned = cleanCellText(raw, 500);
  if (!cleaned) return { url: null, platform: null, embedUrl: null, warning: null };
  const parsed = parseVideoUrl(cleaned);
  if (!parsed) {
    return {
      url: null,
      platform: null,
      embedUrl: null,
      warning: `Invalid or unsupported video URL: ${cleaned}`,
    };
  }
  return {
    url: parsed.url,
    platform: parsed.platform,
    embedUrl: parsed.embedUrl,
    warning: null,
  };
}

/** Backward-compat alias. */
export function normalizeYoutubeUrl(raw?: string | null): {
  url: string | null;
  warning: string | null;
} {
  const r = normalizeVideoUrl(raw);
  return { url: r.url, warning: r.warning };
}
