"use client";

import { useEffect, useRef } from "react";

/**
 * Muted, looping promo video for the landing hero.
 * Autoplays unless the visitor prefers reduced motion (poster shows instead).
 */
export function LandingPromoVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    void video.play().catch(() => {});
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-[#dce6e1] bg-white shadow-[0_24px_70px_-36px_rgba(32,49,47,0.42)] dark:border-[#2b3d38] dark:bg-[#172622]">
      <video
        ref={videoRef}
        className="block aspect-video w-full"
        src="/promo/daystackup-promo.mp4"
        poster="/promo/daystackup-promo-poster.jpg"
        muted
        loop
        playsInline
        preload="metadata"
        controls
        aria-label="DayStackUp product walkthrough video"
      />
    </div>
  );
}
