"use client";

// The landing scrolls in scenes, not pixels: one wheel notch, swipe or key press moves to the next stop
// (first screen → 01 → 02 → 03 → footer), with a set duration and easing, and the chip camera follows the
// scroll. Desktop pointers only — phones keep their own touch scrolling, with CSS snap points (app/chip.css).
// Speed: --scene-ms on :root (app/chip.css). Off for reduced motion.
import { useEffect } from "react";

const QUIET_MS = 240;        // wheel events closer together than this after a move are the trackpad's inertia
const THRESHOLD = 24;        // accumulated wheel delta that counts as one deliberate step
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function SceneScroll() {
  useEffect(() => {
    if (!matchMedia("(min-width: 900px) and (pointer: fine)").matches) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    const duration = () => parseFloat(getComputedStyle(html).getPropertyValue("--scene-ms")) || 950;

    // the stops: top, each story section under the sticky header, and the very bottom (footer)
    const stops = () => {
      const header = document.querySelector<HTMLElement>("header.topbar");
      const hh = header ? header.offsetHeight : 0;
      const max = html.scrollHeight - innerHeight;
      const list = [0];
      document.querySelectorAll<HTMLElement>(".chip-story").forEach((s) => list.push(Math.round(s.getBoundingClientRect().top + scrollY - hh)));
      return [...list.filter((y) => y < max - 8), max];
    };
    const here = (list: number[]) => {   // the stop we are at (or the last one above us)
      let i = 0;
      list.forEach((y, k) => { if (y <= scrollY + 8) i = k; });
      return i;
    };

    let busy = false, lastMove = 0, acc = 0, raf = 0;
    const moveTo = (to: number) => {
      const from = scrollY, ms = duration(), t0 = performance.now();
      if (Math.abs(to - from) < 2) return;
      busy = true;
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        // instant: the site sets scroll-behavior: smooth, which would turn every frame into its own animation
        scrollTo({ top: from + (to - from) * ease(t), behavior: "instant" });
        if (t < 1) raf = requestAnimationFrame(step);
        else { busy = false; lastMove = performance.now(); }
      };
      raf = requestAnimationFrame(step);
    };
    const go = (dir: number) => {
      const list = stops(), i = here(list);
      // between stops (e.g. after a scrollbar drag), "down" goes to the next stop below, "up" to the one we're past
      const atStop = Math.abs(list[i] - scrollY) < 8;
      const k = dir > 0 ? i + 1 : atStop ? i - 1 : i;
      moveTo(list[Math.max(0, Math.min(list.length - 1, k))]);
    };

    const scrollableInside = (el: EventTarget | null) => {
      for (let n = el instanceof Element ? (el as HTMLElement) : null; n && n !== document.body; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) return true;
      }
      return false;
    };
    const onWheel = (e: WheelEvent) => {
      if (html.dataset.chip !== "home" || e.ctrlKey || scrollableInside(e.target)) return;
      e.preventDefault();
      const now = performance.now();
      if (busy) return;
      if (now - lastMove < QUIET_MS) { lastMove = now; return; }   // the tail of the last swipe: swallow, keep waiting
      acc += e.deltaY;
      if (Math.abs(acc) >= THRESHOLD) { go(Math.sign(acc)); acc = 0; }
    };
    const onKey = (e: KeyboardEvent) => {
      if (html.dataset.chip !== "home" || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
      const dir = ({ ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 } as Record<string, number>)[e.key]
        ?? (e.key === " " ? (e.shiftKey ? -1 : 1) : 0);
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        if (!busy) { const list = stops(); moveTo(e.key === "Home" ? 0 : list[list.length - 1]); }
        return;
      }
      if (!dir) return;
      e.preventDefault();
      if (!busy) go(dir);
    };
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("keydown", onKey);
    return () => { removeEventListener("wheel", onWheel); removeEventListener("keydown", onKey); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
