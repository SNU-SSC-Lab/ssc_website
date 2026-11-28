"use client";

// Phones (no WebGL stage): the landing's chip as a quiet background that follows the scroll, like the desktop
// scenes. On the first screen our die sits whole at the top; scrolling down the story it pulls back and settles
// in the middle of the screen as the whole 150 mm wafer of the same die, dimmed behind the text, the die count
// climbing in the corner.
//
// Three stills, all centred on the die's centre (public/chip, made by hero-spike/render_wafer.py from the
// abstracted die): our die, the 5 x 5 dies around it, and the wafer. Each frame sets the layers' size directly,
// so the browser draws the images at their real resolution instead of scaling one bitmap. The wafer images are
// fetched only once the visitor starts scrolling (or after a few idle seconds).
import { useEffect, useRef, useState } from "react";
import { setYellowRoom } from "@/lib/chip/yellow-room.mjs";

const E = 158000, NEAR = 9900, DIE = 1900, P = 1980, DIES = 4009;  // µm, as in render_wafer.py
const TOP = 88;                                                      // the die's top on the first screen (px)
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function ChipBackdrop() {
  const root = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLElement>(null);
  const [deep, setDeep] = useState(false);       // wafer images requested
  const [count, setCount] = useState(1);
  // light theme: the same stills drawn as ink on paper (render_light_stills.py)
  const [tone, setTone] = useState("");
  useEffect(() => {
    const html = document.documentElement, check = () => setTone(html.dataset.theme === "light" ? "-light" : "");
    check();
    const mo = new MutationObserver(check);
    mo.observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const layers = [...el.querySelectorAll<HTMLElement>("[data-um]")];
    const label = el.querySelector<HTMLElement>(".chip-backdrop__count");
    const sheen = el.querySelector<HTMLElement>(".chip-backdrop__sheen");
    const glow = glowRef.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = "";
    const wake = () => setDeep(true);
    const idle = window.setTimeout(wake, 3500);
    const paint = () => {
      raf = 0;
      const W = innerWidth, H = innerHeight;
      // 0 on the first screen → 1 when the third story (process) reaches the upper third of the screen
      const end = document.getElementById("story-process")?.closest("section");
      const span = end ? Math.max(1, end.getBoundingClientRect().top + scrollY - H * .3) : H * 3;
      const p = still ? 0 : Math.min(1, Math.max(0, scrollY / span));
      const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const d0 = Math.min(.8 * W, .36 * H);                              // the die's width on the first screen
      const s0 = d0 / (W * DIE / E), s1 = 1.08;                         // 1.08: the wafer just overfills the width
      const s = Math.exp(Math.log(s0) * (1 - e) + Math.log(s1) * e);
      const cy = (TOP + d0 / 2) * (1 - e) + (H * .5) * e;
      const key = `${s.toFixed(4)}:${W}:${H}:${Math.round(cy)}`;
      if (key === last) return;
      last = key;
      for (const layer of layers) {
        const size = W * (Number(layer.dataset.um) / E) * s;
        layer.style.width = layer.style.height = `${size}px`;
        layer.style.transform = `translate(${(W - size) / 2}px, ${cy - size / 2}px)`;
        // first screen: our die alone; its neighbours and the wafer come in as soon as the scroll starts
        const around = layer.dataset.um === String(DIE) ? 1 : smooth(.015, .1, p);
        layer.style.opacity = String((layer.dataset.fade ? smooth(4, 10, s) : 1) * around);
      }
      // bright on the first screen, quiet behind the stories
      // quiet behind the stories, brighter again once the yellow room is on and the wafer catches the light
      el.style.opacity = String(1 - .62 * smooth(.04, .3, p) + .3 * smooth(.72, .97, p));
      if (label) label.style.opacity = String(smooth(.12, .3, p));
      // story 03: the wafer's reflection band sweeps in and its violet glow comes up; in the light theme the
      // page also goes into the yellow room (dark keeps its navy and lets the glow carry the scene)
      const wafer = smooth(.72, .97, p), dark = document.documentElement.dataset.theme !== "light";
      setYellowRoom(dark ? 0 : wafer);
      if (glow) {
        const size = W * (150000 / E) * s;
        glow.style.width = glow.style.height = `${size}px`;
        glow.style.transform = `translate(${(W - size) / 2}px, ${cy - size / 2}px)`;
        glow.style.opacity = String(wafer * (dark ? 1 : .6));
      }
      if (sheen) {
        const size = W * (150000 / E) * s;
        sheen.style.width = sheen.style.height = `${size}px`;
        sheen.style.transform = `translate(${(W - size) / 2}px, ${cy - size / 2}px)`;
        sheen.style.opacity = String(smooth(.55, .95, p));
        sheen.style.backgroundPosition = `${(1 - smooth(.55, 1, p)) * 100 + 30}% 0`;
      }
      // dies in view: the visible window (µm) in die pitches, never more than the wafer holds
      const vw = E / s, vh = vw * H / W;
      setCount(Math.min(DIES, Math.max(1, Math.round((Math.min(vw, 2 * 75000) / P) * (Math.min(vh, 2 * 75000) / P) * .78))));
    };
    const onScroll = () => { wake(); if (!raf) raf = requestAnimationFrame(paint); };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    paint();
    return () => { setYellowRoom(0); clearTimeout(idle); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [deep]);   // the wafer layers join once fetched
  return <><div className="chip-backdrop" ref={root} aria-hidden="true">
    {/* eslint-disable @next/next/no-img-element -- sized every frame by hand; next/image adds nothing here */}
    {deep && <img data-um={E} src={`/chip/wafer${tone}.webp`} alt="" decoding="async" />}
    {deep && <img data-um={NEAR} data-fade="1" src={`/chip/wafer-near${tone}.webp`} alt="" decoding="async" />}
    <img data-um={DIE} data-fade="1" src={`/chip/die-still${tone}.webp`} alt="" decoding="async" />
    {/* eslint-enable @next/next/no-img-element */}
    <i className="chip-backdrop__sheen" />
    <p className="chip-backdrop__count"><b>{count.toLocaleString("en-US")}</b> DIES · 150 mm</p>
  </div>
  {/* outside the backdrop, so the yellow-room filter does not turn the violet to mud */}
  <i className="chip-backdrop-glow" ref={glowRef} aria-hidden="true" /></>;
}
