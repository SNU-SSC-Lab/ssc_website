"use client";

// A paragraph whose words light up as it scrolls through the screen (technique studied from 21st.dev
// "Scroll word reveal", rewritten). Listens to scroll only while the paragraph is on screen.
import { useEffect, useRef } from "react";

export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) { el?.classList.add("is-static"); return; }
    const words = [...el.querySelectorAll<HTMLElement>("span")];
    let frame = 0;
    const paint = () => {
      frame = 0;
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.82 - r.top) / (r.height + vh * 0.35)));
      const lit = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { addEventListener("scroll", onScroll, { passive: true }); paint(); }
      else removeEventListener("scroll", onScroll);
    });
    io.observe(el);
    return () => { io.disconnect(); removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);
  return <p ref={ref} className={`scroll-words ${className ?? ""}`}>
    {text.split(/(\s+)/).map((part, i) => (part.trim() ? <span key={i}>{part}</span> : part))}
  </p>;
}
