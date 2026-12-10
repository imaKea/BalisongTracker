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

export function VideoEmbed({
  title,
  url,
  platform,
  embedUrl,
  thumbnailUrl,
  watchLabel,
}: Props) {
  const [playing, setPlaying] = useState(false);
  const canEmbed = platform === "youtube" && Boolean(embedUrl);
  const label = platform ? videoPlatformLabel(platform) : "Video";

  if (canEmbed && embedUrl) {
    return (
      <div className="relative aspect-video w-full overflow-hidden border border-outline bg-black">
        {playing ? (
          <iframe
            src={`${embedUrl}?autoplay=1&rel=0&modestbranding=1`}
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
              <span className="text-xs font-semibold">YouTube</span>
            </span>
          </button>
        )}
      </div>
    );
  }

  // Safe fallback for Instagram/TikTok/Facebook/X (and unknown): no script/embed injection.
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative block aspect-video w-full overflow-hidden border border-outline bg-surface-raised"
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
