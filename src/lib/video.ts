export type VideoPlatform = "youtube" | "instagram" | "tiktok" | "facebook" | "x";

export interface ParsedVideo {
  platform: VideoPlatform;
  /** Canonical/original URL to store and link to. */
  url: string;
  /** Safe embeddable URL (only when deterministic and script-free). */
  embedUrl: string | null;
  /** Optional thumbnail URL (YouTube only). */
  thumbnailUrl: string | null;
}

const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

function extractYoutubeIdFromUrl(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") {
    id = url.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else if (url.pathname.startsWith("/embed/"))
      id = url.pathname.split("/")[2] ?? null;
    else if (url.pathname.startsWith("/shorts/"))
      id = url.pathname.split("/")[2] ?? null;
  }
  if (id && YT_ID_RE.test(id)) return id;
  return null;
}

function safeHttpsUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  // Normalize to https for storage.
  url.protocol = "https:";
  // Disallow credentials.
  if (url.username || url.password) return null;
  return url;
}

function hostMatches(host: string, allowed: string[]): boolean {
  const h = host.toLowerCase();
  return allowed.some((a) => h === a || h.endsWith(`.${a}`));
}

function parseInstagram(url: URL): string | null {
  // /p/{code}/, /reel/{code}/, /reels/{code}/, /tv/{code}/
  const m = url.pathname.match(/^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?/);
  if (!m) return null;
  const kind = m[1] === "reels" ? "reel" : m[1];
  return `https://www.instagram.com/${kind}/${m[2]}/`;
}

function parseTikTok(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  // Short vm.tiktok.com / vt.tiktok.com links: keep as-is (no scraping/expansion).
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    const seg = url.pathname.split("/").filter(Boolean)[0];
    if (!seg || !/^[A-Za-z0-9]+$/.test(seg)) return null;
    return `https://${host}/${seg}/`;
  }
  // /@user/video/1234567890
  const m = url.pathname.match(/^\/@([A-Za-z0-9_.-]+)\/video\/(\d+)\/?/);
  if (m) return `https://www.tiktok.com/@${m[1]}/video/${m[2]}`;
  // /t/{code} short form
  const t = url.pathname.match(/^\/t\/([A-Za-z0-9_-]+)\/?/);
  if (t) return `https://www.tiktok.com/t/${t[1]}/`;
  return null;
}

function parseFacebook(url: URL): string | null {
  // Supported public forms: /reel/{id}, /watch/?v=, /{page}/videos/{id}, /share/v/..., /share/r/...
  const p = url.pathname;
  const reel = p.match(/^\/reel\/([A-Za-z0-9_-]+)\/?/);
  if (reel) return `https://www.facebook.com/reel/${reel[1]}/`;
  const share = p.match(/^\/share\/(v|r)\/([A-Za-z0-9_-]+)\/?/);
  if (share) return `https://www.facebook.com/share/${share[1]}/${share[2]}/`;
  const videos = p.match(/^\/[^/]+\/videos\/([A-Za-z0-9_-]+)\/?/);
  if (videos) {
    // keep original page path shape
    const safe = p.match(/^(\/[A-Za-z0-9._-]+\/videos\/[A-Za-z0-9_-]+)\/?/);
    if (safe) return `https://www.facebook.com${safe[1]}/`;
  }
  if (p === "/watch" || p === "/watch/") {
    const v = url.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]+$/.test(v)) return `https://www.facebook.com/watch/?v=${v}`;
  }
  return null;
}

function parseX(url: URL): string | null {
  // /{user}/status/{id}
  const m = url.pathname.match(/^\/([A-Za-z0-9_]{1,30})\/status\/(\d+)\/?/);
  if (!m) return null;
  return `https://x.com/${m[1]}/status/${m[2]}`;
}

export function parseVideoUrl(raw?: string | null): ParsedVideo | null {
  if (!raw) return null;
  const url = safeHttpsUrl(raw);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube
  if (
    hostMatches(host, ["youtube.com", "youtu.be", "youtube-nocookie.com", "m.youtube.com"])
  ) {
    const id = extractYoutubeIdFromUrl(url);
    if (!id) return null;
    return {
      platform: "youtube",
      url: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }

  // Instagram
  if (hostMatches(host, ["instagram.com", "instagr.am"])) {
    const normalized = parseInstagram(url);
    if (!normalized) return null;
    return { platform: "instagram", url: normalized, embedUrl: null, thumbnailUrl: null };
  }

  // TikTok
  if (hostMatches(host, ["tiktok.com"])) {
    const normalized = parseTikTok(url);
    if (!normalized) return null;
    return { platform: "tiktok", url: normalized, embedUrl: null, thumbnailUrl: null };
  }

  // Facebook
  if (hostMatches(host, ["facebook.com", "fb.watch", "fb.com"])) {
    // fb.watch short links keep as https://fb.watch/{code}/
    if (host === "fb.watch") {
      const seg = url.pathname.split("/").filter(Boolean)[0];
      if (!seg || !/^[A-Za-z0-9_-]+$/.test(seg)) return null;
      return { platform: "facebook", url: `https://fb.watch/${seg}/`, embedUrl: null, thumbnailUrl: null };
    }
    const normalized = parseFacebook(url);
    if (!normalized) return null;
    return { platform: "facebook", url: normalized, embedUrl: null, thumbnailUrl: null };
  }

  // X / Twitter
  if (hostMatches(host, ["x.com", "twitter.com", "mobile.twitter.com"])) {
    const normalized = parseX(url);
    if (!normalized) return null;
    return { platform: "x", url: normalized, embedUrl: null, thumbnailUrl: null };
  }

  return null;
}

export function isSupportedVideoUrl(raw?: string | null): boolean {
  return parseVideoUrl(raw) !== null;
}

/** Backward-compat: keep existing youtube_url field in sync. */
export function youtubeUrlFromParsed(parsed: ParsedVideo | null): string | null {
  if (!parsed || parsed.platform !== "youtube") return null;
  return parsed.url;
}

export function videoPlatformLabel(platform: VideoPlatform): string {
  switch (platform) {
    case "youtube": return "YouTube";
    case "instagram": return "Instagram";
    case "tiktok": return "TikTok";
    case "facebook": return "Facebook";
    case "x": return "X";
  }
}
