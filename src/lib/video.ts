export type VideoPlatform = "youtube" | "instagram" | "tiktok" | "facebook" | "x" | "drive" | "dropbox" | "mediafire";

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

function parseInstagram(url: URL): { url: string; embedUrl: string } | null {
  // /p/{code}/, /reel/{code}/, /reels/{code}/, /tv/{code}/
  const m = url.pathname.match(/^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?/);
  if (!m) return null;
  const kind = m[1] === "reels" ? "reel" : m[1];
  const canonical = `https://www.instagram.com/${kind}/${m[2]}/`;
  return { url: canonical, embedUrl: `${canonical}embed/captioned/` };
}

function parseTikTok(url: URL): { url: string; embedUrl: string | null } | null {
  const host = url.hostname.toLowerCase();
  // Short vm.tiktok.com / vt.tiktok.com links: keep as-is (no scraping/expansion).
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    const seg = url.pathname.split("/").filter(Boolean)[0];
    if (!seg || !/^[A-Za-z0-9]+$/.test(seg)) return null;
    return { url: `https://${host}/${seg}/`, embedUrl: null };
  }
  // /@user/video/1234567890
  const m = url.pathname.match(/^\/@([A-Za-z0-9_.-]+)\/video\/(\d+)\/?/);
  if (m) return { url: `https://www.tiktok.com/@${m[1]}/video/${m[2]}`, embedUrl: `https://www.tiktok.com/embed/v2/${m[2]}` };
  // /t/{code} short form
  const t = url.pathname.match(/^\/t\/([A-Za-z0-9_-]+)\/?/);
  if (t) return { url: `https://www.tiktok.com/t/${t[1]}/`, embedUrl: null };
  return null;
}

function parseFacebook(url: URL): { url: string; embedUrl: string } | null {
  // Supported public forms: /reel/{id}, /watch/?v=, /{page}/videos/{id}, /share/v/..., /share/r/...
  const p = url.pathname;
  let canonical: string | null = null;
  const reel = p.match(/^\/reel\/([A-Za-z0-9_-]+)\/?/);
  if (reel) canonical = `https://www.facebook.com/reel/${reel[1]}/`;
  const share = p.match(/^\/share\/(v|r)\/([A-Za-z0-9_-]+)\/?/);
  if (!canonical && share) canonical = `https://www.facebook.com/share/${share[1]}/${share[2]}/`;
  const videos = p.match(/^\/[^/]+\/videos\/([A-Za-z0-9_-]+)\/?/);
  if (!canonical && videos) {
    const safe = p.match(/^(\/[A-Za-z0-9._-]+\/videos\/[A-Za-z0-9_-]+)\/?/);
    if (safe) canonical = `https://www.facebook.com${safe[1]}/`;
  }
  if (!canonical && (p === "/watch" || p === "/watch/")) {
    const v = url.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]+$/.test(v)) canonical = `https://www.facebook.com/watch/?v=${v}`;
  }
  if (!canonical) return null;
  return { url: canonical, embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonical)}&show_text=false` };
}

function parseX(url: URL): { url: string; embedUrl: string } | null {
  // /{user}/status/{id}
  const m = url.pathname.match(/^\/([A-Za-z0-9_]{1,30})\/status\/(\d+)\/?/);
  if (!m) return null;
  return {
    url: `https://x.com/${m[1]}/status/${m[2]}`,
    embedUrl: `https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${m[2]}`,
  };
}

function parseDrive(url: URL): { url: string; embedUrl: string } | null {
  const m = url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]+)\//);
  if (!m) return null;
  const id = m[1];
  return { url: `https://drive.google.com/file/d/${id}/view`, embedUrl: `https://drive.google.com/file/d/${id}/preview` };
}

function parseDropbox(url: URL): { url: string; embedUrl: string } | null {
  // https://www.dropbox.com/s/<id>/<name>?dl=0 or /scl/fi/...
  if (!/^\/(s|scl\/fi)\//.test(url.pathname)) return null;
  const clean = new URL(url.toString());
  clean.search = "";
  clean.hash = "";
  const raw = new URL(clean.toString());
  raw.searchParams.set("raw", "1");
  return { url: clean.toString(), embedUrl: raw.toString() };
}

function parseMediafire(url: URL): { url: string; embedUrl: string | null } | null {
  const m = url.pathname.match(/^\/file\/([A-Za-z0-9]+)\/?/);
  if (!m) return { url: url.toString(), embedUrl: null };
  return { url: `https://www.mediafire.com/file/${m[1]}/`, embedUrl: null };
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
    return { platform: "instagram", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
  }

  // TikTok
  if (hostMatches(host, ["tiktok.com"])) {
    const normalized = parseTikTok(url);
    if (!normalized) return null;
    return { platform: "tiktok", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
  }

  // Facebook
  if (hostMatches(host, ["facebook.com", "fb.watch", "fb.com"])) {
    // fb.watch short links keep as https://fb.watch/{code}/
    if (host === "fb.watch") {
      const seg = url.pathname.split("/").filter(Boolean)[0];
      if (!seg || !/^[A-Za-z0-9_-]+$/.test(seg)) return null;
      const canonical = `https://fb.watch/${seg}/`;
      return { platform: "facebook", url: canonical, embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonical)}&show_text=false`, thumbnailUrl: null };
    }
    const normalized = parseFacebook(url);
    if (!normalized) return null;
    return { platform: "facebook", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
  }

  // X / Twitter
  if (hostMatches(host, ["x.com", "twitter.com", "mobile.twitter.com"])) {
    const normalized = parseX(url);
    if (!normalized) return null;
    return { platform: "x", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
  }

  // Google Drive
  if (hostMatches(host, ["drive.google.com"])) {
    const normalized = parseDrive(url);
    if (!normalized) return null;
    return { platform: "drive", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
  }

  // Dropbox
  if (hostMatches(host, ["dropbox.com"])) {
    const normalized = parseDropbox(url);
    if (!normalized) return null;
    return { platform: "dropbox", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
  }

  // MediaFire
  if (hostMatches(host, ["mediafire.com"])) {
    const normalized = parseMediafire(url);
    if (!normalized) return null;
    return { platform: "mediafire", url: normalized.url, embedUrl: normalized.embedUrl, thumbnailUrl: null };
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
    case "drive": return "Google Drive";
    case "dropbox": return "Dropbox";
    case "mediafire": return "MediaFire";
  }
}
