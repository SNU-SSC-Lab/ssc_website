"use client";

import { useEffect, useRef, useState } from "react";
import { useChip } from "@/components/chip/chip-stage";
import { HomeMotion } from "@/components/chip/home-motion";

/** Keep the first screen on its plain stage colour until its chip, fonts and logo can appear together. */
export function HomeReveal({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const { ready } = useChip();
  const [assetsReady, setAssetsReady] = useState(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Failed fonts/images must not keep navigation hidden indefinitely.
    const timeout = window.setTimeout(() => setExpired(true), 12500);
    const images = Array.from(root.current?.querySelectorAll<HTMLImageElement>(".chip-hero img") ?? []);
    void Promise.allSettled([document.fonts.ready, ...images.map((image) => image.decode())]).then(() => {
      if (!cancelled) setAssetsReady(true);
    });
    return () => { cancelled = true; clearTimeout(timeout); };
  }, []);

  const visible = expired || (ready && assetsReady);
  return <div ref={root} className="site-shell chip-home" data-home-ready={visible}>
    {children}
    {visible && <HomeMotion />}
  </div>;
}
