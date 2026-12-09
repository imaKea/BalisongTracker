"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

export function YoutubeFacade({
  videoId,
  embedUrl,
  title,
}: {
  videoId: string;
  embedUrl: string;
  title: string;
}) {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
        <iframe
          src={`${embedUrl}?autoplay=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      aria-label={`Play ${title}`}
      className="group relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-black cursor-pointer"
    >
      <Image
        src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
        alt={title}
        fill
        sizes="(max-width: 768px) 100vw, 800px"
        className="object-cover opacity-90 transition-opacity group-hover:opacity-100"
        loading="lazy"
      />
      <div className="absolute inset-0 flex items-center justify-center bg-black/25">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_0_24px_var(--glow)] transition-transform group-hover:scale-105">
          <Play className="h-6 w-6 fill-current ml-0.5" />
        </span>
      </div>
    </button>
  );
}
