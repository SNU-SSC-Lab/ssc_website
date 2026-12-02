"use client";

// Counters and story steps start after the landing is ready. The first-screen entrances are in chip.css:
// the headline's masked lines descend in parallel while the chip fades in.
import { useEffect } from "react";

export function HomeMotion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll(".chip-step").forEach((s) => s.classList.add("is-done"));
      return;
    }
    const timers: number[] = [];
    const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms));

    const k = document.querySelector<HTMLElement>("[data-scramble]");
    if (k) {
      const target = k.textContent ?? "", glyphs = "0123456789ABCDEF/";
      let n = 0;
      const id = window.setInterval(() => {
        const done = (n / 26) * target.length;
        k.textContent = [...target].map((ch, i) => (ch === " " || i < done ? ch : glyphs[(Math.random() * glyphs.length) | 0])).join("");
        if (++n > 26) { window.clearInterval(id); k.textContent = target; }
      }, 34);
      timers.push(id);
    }
    later(() => {
      document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
        const to = Number(el.dataset.count), start = performance.now();
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / 1200), e = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(to * e)).padStart(el.dataset.pad ? Number(el.dataset.pad) : 0, "0");
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, 0);

    const steps = document.querySelector(".chip-steps");
    const io = steps && new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io?.disconnect();
      steps.querySelectorAll<HTMLElement>(".chip-step").forEach((st, i) => {
        later(() => st.classList.add("is-run"), i * 380);
        later(() => { st.classList.remove("is-run"); st.classList.add("is-done"); }, i * 380 + 380);
      });
    }, { threshold: 0.5 });
    if (steps && io) io.observe(steps);
    return () => { timers.forEach((t) => { window.clearTimeout(t); window.clearInterval(t); }); io?.disconnect(); };
  }, []);
  return null;
}
