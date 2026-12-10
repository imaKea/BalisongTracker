import { parseVideoUrl } from "./video";

/**
 * Extract a YouTube video ID from standard watch, short, or embed URLs.
 * Kept for backward compatibility; prefer parseVideoUrl().
 */
export function extractYoutubeId(url?: string | null): string | null {
  const parsed = parseVideoUrl(url);
  if (!parsed || parsed.platform !== "youtube" || !parsed.embedUrl) return null;
  const m = parsed.embedUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
  return m?.[1] ?? null;
}

export function toYoutubeNocookieEmbedUrl(url?: string | null): string | null {
  const parsed = parseVideoUrl(url);
  if (!parsed || parsed.platform !== "youtube") return null;
  return parsed.embedUrl;
}
