"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";

import { VideoIcon } from "@/components/icons";

type Props = {
  src: string;
  alt: string;
  className?: string;
};

export default function VideoThumb({ src, alt, className = "" }: Props) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // The browser can fail the image before React hydrates and attaches onError.
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailed(true);
    }
  }, [src]);

  if (failed) {
    return (
      <span className={`thumb-fallback ${className}`} aria-hidden="true">
        <VideoIcon className="size-5" />
      </span>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
