"use client";

// The chip stage lives in the locale layout, so it survives client navigations. The landing page shows it;
// a page covers it (and it stops drawing). Moving between them is a flight over the chip:
//   landing → page : fly to the page's block → select it → the selection grows into the page
//   page → page    : the page thins out while the camera glides from module to module → a quick opening (~1.2 s)
//   page → landing : the page folds back onto its block → fly out
// Browsers that should not run it (phones, no WebGL2, data saver) get a still image and plain navigation.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { entrySide } from "@/lib/chip/camera.mjs";
import { blockFor, slugOf } from "@/lib/chip/targets.mjs";
import { ChipBackdrop } from "@/components/chip/chip-backdrop";

type Block = { id: number; special: number; inst: string; module: string; cells: number; bbox: number[]; box?: number[]; center: number[]; port?: string; split?: [number, number] };
type Rect = { left: number; top: number; right: number; bottom: number };
type Engine = {
  modules: Block[];
  setMode(m: "home" | "page"): void; setStory(s: number): void; setHover(id: number): void; hold(on: boolean): void;
  flyTo(b: Block, o?: { fast?: boolean }): Promise<void>; flyHome(): Promise<void>; placeAt(b: Block): void;
  setDive(on: boolean): void; rect(b: Block): Rect | null; destroy(): void;
};
type ChipApi = {
  /** Call from a Link's onNavigate: takes over the navigation when the stage can animate it. */
  intercept(event: { preventDefault(): void }, href: string): void;
  hover(slug: string | null): void;
  block(slug: string): Block | null;
};

const ChipContext = createContext<ChipApi>({ intercept: () => {}, hover: () => {}, block: () => null });
export const useChip = () => useContext(ChipContext);

/** The landing's scene number for a scroll position: 0 at the top, n when the n-th story section sits under
 *  the header (the scene scrolling stops there), fractions in between, past the last one by screen heights. */
function storyAt(y: number) {
  const hh = document.querySelector<HTMLElement>("header.topbar")?.offsetHeight ?? 0;
  const stops = [0, ...Array.from(document.querySelectorAll<HTMLElement>(".chip-story"), (el) => el.getBoundingClientRect().top + scrollY - hh)];
  for (let i = 1; i < stops.length; i++) if (y < stops[i]) return i - 1 + (y - stops[i - 1]) / Math.max(1, stops[i] - stops[i - 1]);
  return stops.length - 1 + (y - stops[stops.length - 1]) / innerHeight;
}

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const insetOf = (r: Rect) => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)`;

export function ChipStage({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const selRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const busy = useRef(false);
  const pathRef = useRef(pathname);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const slug = slugOf(pathname);
  const onHome = slug === "";

  // start the engine after first paint, only where it should run
  useEffect(() => {
    let cancelled = false;
    const fallback = () => {
      if (cancelled) return;
      cancelled = true;
      engineRef.current?.destroy();
      engineRef.current = null;
      setSupported(false);
    };
    // A stalled download must not leave a permanent loading indicator.
    const timeout = window.setTimeout(fallback, 12000);
    const start = async () => {
      try {
        const mod = await import("@/lib/chip/engine.mjs");
        if (cancelled) return;
        const ok = mod.chipStageSupported();
        if (!ok || !canvasRef.current) { clearTimeout(timeout); fallback(); return; }
        setSupported(true);
        const engine = (await mod.createChipEngine(canvasRef.current, { onReady: () => {
          if (cancelled) return;
          clearTimeout(timeout);
          setReady(true);
        } })) as Engine | null;
        if (cancelled) { engine?.destroy(); return; }
        if (!engine) { clearTimeout(timeout); fallback(); return; }
        engineRef.current = engine;
        const s = slugOf(pathRef.current);
        if (s === "") { engine.setMode("home"); engine.setStory(storyAt(scrollY)); }   // a reload mid-page starts on that scene
        else {
          // Covered pages intentionally do not draw; their loaded engine needs no first-frame deadline.
          clearTimeout(timeout);
          const b = blockFor(s, engine.modules); if (b) engine.placeAt(b); engine.setMode("page");
        }
      } catch { clearTimeout(timeout); fallback(); }
    };
    const idle = (window as Window & { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 120));
    idle(() => { if (!cancelled) void start(); });
    return () => { cancelled = true; clearTimeout(timeout); engineRef.current?.destroy(); engineRef.current = null; };
  }, []);

  // route changes that we did not animate (back/forward, typed URLs) just put the stage in the right state
  useEffect(() => {
    pathRef.current = pathname;
    document.documentElement.dataset.chip = onHome ? "home" : "page";
    const engine = engineRef.current;
    if (!engine || busy.current) return;
    if (onHome) { engine.setMode("home"); engine.setDive(false); void engine.flyHome(); }   // still on a block (e.g. a click mid-flight): fly out
    else { const b = blockFor(slug, engine.modules); if (b) engine.placeAt(b); engine.setMode("page"); }
  }, [pathname, onHome, slug]);

  // the landing story follows the scroll
  useEffect(() => {
    if (!onHome) return;
    const onScroll = () => engineRef.current?.setStory(storyAt(scrollY));
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, [onHome]);

  const arrive = useCallback(async (href: string) => {   // resolves once the router has shown href
    // the curtain covers the screen by now: start the new page at its top (not at the old page's scroll, for a frame)
    scrollTo({ top: 0, behavior: "instant" });
    router.push(href, { scroll: false });
    const until = performance.now() + 4000;
    while (pathRef.current !== href && performance.now() < until) await sleep(30);
  }, [router]);

  const openPage = useCallback(async (block: Block, href: string, fast: boolean) => {
    const engine = engineRef.current!, curtain = curtainRef.current!, sel = selRef.current!;
    await engine.flyTo(block, { fast });
    const r = engine.rect(block);
    if (r) Object.assign(sel.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.right - r.left}px`, height: `${r.bottom - r.top}px` });
    sel.dataset.on = "1";
    await sleep(reduceMotion() ? 0 : fast ? 120 : 380);   // the one stop: the lit block, held a moment
    const [dx, dy] = entrySide(block.center, block.special);
    document.documentElement.style.setProperty("--chip-dx", dx.toFixed(2));
    document.documentElement.style.setProperty("--chip-dy", dy.toFixed(2));
    if (!fast) engine.setDive(true);   // page -> page stays at one scale: no push-in as the page opens
    curtain.dataset.on = "1";
    const open = curtain.animate([
      { clipPath: r ? insetOf(r) : "inset(50%)", backgroundColor: "rgba(244,241,236,.14)" },
      { backgroundColor: "rgba(244,241,236,.55)", offset: 0.45 },
      { clipPath: "inset(0px)", backgroundColor: "rgba(244,241,236,1)" },
    ], { duration: fast ? 400 : 820, easing: "cubic-bezier(.75,0,.2,1)", fill: "forwards" });
    delete sel.dataset.on;
    // start the route change once the curtain is mostly paper, so the page is ready when it is full
    const arrived = sleep((fast ? 400 : 820) * 0.75).then(() => arrive(href));
    await open.finished;
    await arrived;
    document.documentElement.dataset.chipEnter = "1";
    const reveal = curtain.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 200 : 300, easing: "ease-out", fill: "forwards" });
    await reveal.finished;
    curtain.getAnimations().forEach((a) => a.cancel()); delete curtain.dataset.on;
    setTimeout(() => delete document.documentElement.dataset.chipEnter, 900);
  }, [arrive]);

  const intercept = useCallback((event: { preventDefault(): void }, href: string) => {
    const engine = engineRef.current;
    const toSlug = slugOf(href);
    if (!engine || busy.current || href === pathRef.current) return;
    const target = toSlug ? blockFor(toSlug, engine.modules) : null;
    const fromHome = slugOf(pathRef.current) === "";
    if (toSlug && !target) return;                       // a page with no place on the chip: plain navigation
    if (!toSlug && fromHome) return;
    event.preventDefault();
    busy.current = true;
    router.prefetch(href);                               // the page loads while we fly
    (async () => {
      try {
        if (target && fromHome) {
          document.documentElement.dataset.chipFly = "1";   // the landing copy steps aside so the whole chip shows
          await openPage(target as Block, href, false);
        } else if (target) {                              // page → page: the page thins out over the chip
          engine.hold(true);
          document.documentElement.dataset.chip = "reveal";
          await openPage(target as Block, href, true);
          engine.hold(false);
        } else {                                          // page → landing: fold the page back onto its block
          const curtain = curtainRef.current!;
          const from = blockFor(slugOf(pathRef.current), engine.modules);
          engine.hold(true);
          document.documentElement.dataset.chipFly = "1";   // the landing copy waits until the camera is home
          curtain.dataset.on = "1";
          curtain.animate([{ clipPath: "inset(0px)", backgroundColor: "rgba(244,241,236,1)" }], { duration: 1, fill: "forwards" });
          await arrive(href);
          engine.setMode("home"); engine.setDive(false);
          const r = from ? engine.rect(from) : null;
          const fold = curtain.animate([
            { clipPath: "inset(0px)", backgroundColor: "rgba(244,241,236,1)" },
            { clipPath: r ? insetOf(r) : "inset(50%)", backgroundColor: "rgba(244,241,236,.1)" },
          ], { duration: 640, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" });
          await fold.finished;
          curtain.getAnimations().forEach((a) => a.cancel()); delete curtain.dataset.on;
          await engine.flyHome();
          engine.hold(false);
        }
      } finally {
        busy.current = false;
        delete document.documentElement.dataset.chipFly;
        const now = slugOf(pathRef.current);
        document.documentElement.dataset.chip = now === "" ? "home" : "page";
        if (now !== "") {
          // a link clicked mid-flight navigated without us: settle on wherever the visitor ended up
          const b = toSlug !== now ? blockFor(now, engine.modules) : null;
          if (b) engine.placeAt(b as Block);
          engine.setMode("page");
        } else if (toSlug) {   // they went home while we were flying to a page: fly back out
          engine.setMode("home"); engine.setDive(false);
          void engine.flyHome();
        }
      }
    })();
  }, [arrive, openPage, router]);

  const api = useMemo<ChipApi>(() => ({
    intercept,
    hover(s) {
      const engine = engineRef.current;
      if (!engine) return;
      const b = s ? blockFor(s, engine.modules) : null;
      engine.setHover(b ? b.id : 0);
    },
    block(s) { const engine = engineRef.current; return engine ? (blockFor(s, engine.modules) as Block | null) : null; },
  }), [intercept]);

  // phones and browsers without WebGL draw the chip from stills; pages can show their own still-only scenes
  useEffect(() => {
    if (supported === undefined || supported === null) return;
    document.documentElement.dataset.stage = supported ? "gl" : "still";
  }, [supported]);

  return <ChipContext.Provider value={api}>
    <div className="chip-stage" aria-hidden="true">
      {supported !== false && <canvas ref={canvasRef} className="chip-stage__canvas" style={{ visibility: ready ? undefined : "hidden" }} />}
      {(!ready || supported === false) && <div className="chip-stage__still" />}
      {supported === false && <ChipBackdrop />}
      <div ref={selRef} className="chip-stage__sel"><i /><i /><i /><i /></div>
      <div ref={curtainRef} className="chip-stage__curtain" />
    </div>
    {onHome && supported !== false && !ready && <div className="chip-loading" role="status">
      <span className="chip-loading__spinner" aria-hidden="true" />
      <span>{pathname.startsWith("/ko") ? "3D 칩을 불러오는 중입니다" : "Loading the 3D chip"}</span>
    </div>}
    {children}
  </ChipContext.Provider>;
}
