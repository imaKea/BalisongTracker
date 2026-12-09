"use client";

import { useState } from "react";
import Image from "next/image";
import {
  getImageSrc,
  isGoogleFormsImageUrl,
} from "@/lib/images/url";

export interface GalleryImage {
  id: string;
  url: string;
}

export function BalisongGallery({
  images,
  alt,
}: {
  images: GalleryImage[];
  alt: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-outline bg-surface-raised text-sm text-muted-foreground">
        No image
      </div>
    );
  }

  const current = images[activeIndex] ?? images[0];

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-outline bg-surface-raised">
        <Image
          src={getImageSrc(current.url)}
          alt={alt}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover"
          loading="lazy"
          unoptimized={isGoogleFormsImageUrl(current.url)}
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 ${
                idx === activeIndex
                  ? "border-primary"
                  : "border-outline opacity-70 hover:opacity-100"
              }`}
            >
              <Image
                src={getImageSrc(img.url)}
                alt={`${alt} ${idx + 1}`}
                fill
                sizes="80px"
                className="object-cover"
                loading="lazy"
                unoptimized={isGoogleFormsImageUrl(img.url)}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
