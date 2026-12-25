"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Draws the lines of the SVG inside once, when it first enters the screen (.is-waiting / .is-drawn in pages.css).
 *  Without JS, or with "reduce motion", the drawing is simply there. */
export function Draw({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("is-waiting");
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.classList.replace("is-waiting", "is-drawn");
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`draw ${className}`}>{children}</div>;
}
