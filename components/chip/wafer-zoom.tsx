"use client";

// Phones (no WebGL stage): the wafer scene of the landing as a scroll-driven zoom. One die fills the frame, and as
// you scroll it pulls back until the whole 150 mm wafer of the same die is in view, the die count climbing.
// Three stills, all centred on the die's centre (public/chip, made by hero-spike/render_wafer.py from the
// abstracted die): the wafer, the 5 x 5 dies around ours (sharp at the start), and our die. Each frame sets the
// layers' size directly, so the browser draws the images at their real resolution instead of scaling a bitmap.
import { useEffect, useRef, useState } from "react";

const E = 158000, NEAR = 9900, DIE = 1900, P = 1980, DIES = 4009;   // µm, same as render_wafer.py
const S0 = 0.74 / (DIE / E);                                          // start: our die fills 74 % of the frame

export function WaferZoom({ caption }: { caption: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(1);
  // only where the chip is drawn from stills (the stage marks <html data-stage>); elsewhere the images never load
  const [on, setOn] = useState(false);
  useEffect(() => {
    const html = document.documentElement, check = () => setOn(html.dataset.stage === "still");
    check();
    const mo = new MutationObserver(check);
    mo.observe(html, { attributes: true, attributeFilter: ["data-stage"] });
    return () => mo.disconnect();
  }, []);
  useEffect(() => {
    const el = box.current, fr = frame.current;
    if (!on || !el || !fr) return;
    const layers = [...fr.querySelectorAll<HTMLElement>("[data-um]")];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = "";
    const paint = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = still ? 1 : Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;                 // ease in-out
      const s = Math.pow(S0, 1 - e), w = fr.clientWidth;
      const key = `${s.toFixed(4)}:${w}`;              // the frame may have been hidden (width 0) on the last paint
      if (!w || key === last) return;
      last = key;
      for (const layer of layers) {
        const size = w * (Number(layer.dataset.um) / E) * s;
        layer.style.width = layer.style.height = `${size}px`;
        layer.style.transform = `translate(${(w - size) / 2}px, ${(w - size) / 2}px)`;
        if (layer.dataset.fade) layer.style.opacity = String(Math.min(1, Math.max(0, (s - 4) / 6)));
      }
      setCount(Math.min(DIES, Math.max(1, Math.round(((E / s) / P) ** 2 * .645))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); paint(); }
      else { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); }
    }, { rootMargin: "200px 0px" });
    io.observe(el);
    paint();
    return () => { io.disconnect(); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [on]);
  if (!on) return null;
  return <div className="wafer-zoom" ref={box} aria-hidden="true">
    <figure className="wafer-zoom__frame" ref={frame}>
      {/* eslint-disable @next/next/no-img-element -- sized every frame by hand; next/image adds nothing here */}
      <img data-um={E} src="/chip/wafer.webp" alt="" loading="lazy" decoding="async" />
      <img data-um={NEAR} data-fade="1" src="/chip/wafer-near.webp" alt="" loading="lazy" decoding="async" />
      <img data-um={DIE} data-fade="1" src="/chip/die-still.webp" alt="" loading="lazy" decoding="async" />
      {/* eslint-enable @next/next/no-img-element */}
      <figcaption><span>{caption}</span><b>{count.toLocaleString("en-US")}</b><small>DIES · 150 mm</small></figcaption>
    </figure>
  </div>;
}
