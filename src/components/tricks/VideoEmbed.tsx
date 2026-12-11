"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { videoPlatformLabel, type VideoPlatform } from "@/lib/video";

type Props = {
  title: string;
  url: string;
  platform: VideoPlatform | null;
  embedUrl: string | null;
  thumbnailUrl?: string | null;
  watchLabel: string;
};

function safeEmbedSrc(platform: VideoPlatform | null, embedUrl: string | null): string | null {
  if (!embedUrl) return null;
  try {
    const u = new URL(embedUrl);
    if (u.protocol !== "https:") return null;
    const h = u.hostname.toLowerCase();
    const ok =
      (platform === "youtube" && (h === "www.youtube-nocookie.com" || h === "youtube.com" || h === "www.youtube.com")) ||
      (platform === "instagram" && (h === "www.instagram.com" || h === "instagram.com")) ||
      (platform === "tiktok" && (h === "www.tiktok.com" || h === "tiktok.com")) ||
      (platform === "facebook" && (h === "www.facebook.com" || h === "facebook.com" || h === "web.facebook.com")) ||
      (platform === "x" && (h === "platform.twitter.com")) ||
      (platform === "drive" && (h === "drive.google.com")) ||
      (platform === "dropbox" && (h === "www.dropbox.com" || h === "dropbox.com"));
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}

function isVertical(platform: VideoPlatform | null, url: string): boolean {
  if (platform === "tiktok") return true;
  if (platform === "instagram") return /\/(reel|reels|tv)\//.test(url);
  if (platform === "facebook") return /\/reel\//.test(url) || /\/share\/r\//.test(url);
  return false;
}

export function VideoEmbed({
  title,
  url,
  platform,
  embedUrl,
  thumbnailUrl,
  watchLabel,
}: Props) {
  const [playing, setPlaying] = useState(false);
  const safeSrc = safeEmbedSrc(platform, embedUrl);
  const label = platform ? videoPlatformLabel(platform) : "Video";
  const vertical = isVertical(platform, url);
  const frameClass = vertical
    ? "relative mx-auto aspect-[9/16] w-full max-w-[360px] overflow-hidden border border-outline bg-black"
    : "relative aspect-video w-full overflow-hidden border border-outline bg-black";
  const linkClass = vertical
    ? "group relative mx-auto block aspect-[9/16] w-full max-w-[360px] overflow-hidden border border-outline bg-surface-raised"
    : "group relative block aspect-video w-full overflow-hidden border border-outline bg-surface-raised";

  // Dropbox raw links play best as <video>
  if (safeSrc && platform === "dropbox") {
    return (
      <div className={frameClass}>
        <video src={safeSrc} controls playsInline preload="metadata" className="absolute inset-0 h-full w-full" />
      </div>
    );
  }

  if (safeSrc) {
    const src = platform === "youtube"
      ? `${safeSrc}${safeSrc.includes("?") ? "&" : "?"}autoplay=1&rel=0&modestbranding=1`
      : safeSrc;
    return (
      <div className={frameClass}>
        {playing ? (
          <iframe
            src={src}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            loading="lazy"
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex h-full w-full items-center justify-center"
            aria-label={`Play ${title}`}
          >
            {thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote thumbnail URL varies by platform
              <img
                src={thumbnailUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : null}
            <div className="absolute inset-0 bg-black/35 transition-colors group-hover:bg-black/45" />
            <span className="relative inline-flex h-14 min-w-14 items-center justify-center gap-2 rounded-full bg-white/95 px-4 text-ink shadow-md transition-transform duration-150 group-hover:scale-105">
              <Play className="h-5 w-5 fill-current" />
              <span className="text-xs font-semibold">{label}</span>
            </span>
          </button>
        )}
      </div>
    );
  }

  // Safe fallback when no deterministic embed is available.
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="absolute inset-0 bg-[linear-gradient(135deg,var(--surface-raised),var(--surface))]" />
      )}
      <div className="absolute inset-0 bg-black/25" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-semibold text-ink shadow-md">
          <ExternalLink className="h-4 w-4" />
          {watchLabel} {label}
        </span>
        <span className="max-w-[90%] truncate font-mono text-[11px] text-white/90">
          {url}
        </span>
      </div>
    </a>
  );
}
