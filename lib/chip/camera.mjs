// Camera maths for the chip stage, kept pure so it can be tested without a browser.
// A camera is { cx, cy, lz }: the chip point (µm) at the screen centre and log(µm per device pixel).

export const DIE = [0, 0, 1900, 1900];
export const CORE = [636.4, 638, 1263.6, 1262];

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const inOutCubic = (s) => (s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2);
export const inOutSine = (s) => (1 - Math.cos(Math.PI * s)) / 2;

/** Fit a block's bbox into the right part of the screen (the left keeps room for text). */
export function blockCam([x0, y0, x1, y1], W, H) {
  const umPx = Math.max((x1 - x0) / (W * 0.46), (y1 - y0) / (H * 0.6));
  return { cx: (x0 + x1) / 2 - W * 0.16 * umPx, cy: (y0 + y1) / 2 - H * 0.03 * umPx, lz: Math.log(umPx) };
}

/** The whole die, fitted to the screen's own aspect (below a header `top` device px tall), centred. */
export function fitCam(W, H, top = 0) {
  const umPx = Math.max((1900 * 1.14) / W, (1900 * 1.14) / Math.max(1, H - top));
  return { cx: 950, cy: 950 + (top / 2) * umPx, lz: Math.log(umPx) };
}

/** The landing camera: whole die → the core (intro k: 0..1), drifting slightly, following the pointer. */
export function heroCam(k, t, W, H, pointer = { x: 0.5, y: 0.5 }) {
  const dieUmPx = (1900 * 1.08) / H, coreUmPx = 1040 / H;
  const umPx = Math.exp(lerp(Math.log(dieUmPx), Math.log(coreUmPx), k));
  const drift = Math.sin(t * 0.05) * 24;
  return {
    cx: lerp(950 - W * 0.14 * dieUmPx, 950 + drift - W * 0.17 * umPx, k) + (pointer.x - 0.5) * 50 * k,
    cy: lerp(950, 950 + drift * 0.4, k) - (pointer.y - 0.5) * 34 * k,
    lz: Math.log(umPx),
  };
}

/** Story on the landing page: s = 0 hero, 1 whole die, 2 routing up close, 3 the wafer. */
export function storyCam(hero, s, W, H) {
  const sc = (fx, fy, ox, umPx) => ({ fx, fy, ox, lz: Math.log(umPx) });
  const scenes = [
    { fx: hero.cx, fy: hero.cy, ox: 0, lz: hero.lz },
    sc(950, 950, 0.19, (1900 * 1.25) / H),
    sc(1000, 985, 0.19, 210 / H),
    sc(950, 950, 0.19, 158000 / H),
  ];
  const t = Math.min(3, Math.max(0, s));
  const i = Math.min(2, Math.floor(t)), e = t - i;   // linear: the scroll itself is eased (scene scrolling)
  const a = scenes[i], b = scenes[i + 1];
  const lz = lerp(a.lz, b.lz, e), ox = lerp(a.ox, b.ox, e);
  return { cx: lerp(a.fx, b.fx, e) - W * ox * Math.exp(lz), cy: lerp(a.fy, b.fy, e), lz };
}

/** How much of the wafer to show for a story position. */
export const waferAmount = (s) => clamp01((s - 2.15) / 0.55);

/** A chip bbox (µm) in CSS pixels under a camera. */
export function screenRect([x0, y0, x1, y1], cam, W, H, dpr) {
  const umPx = Math.exp(cam.lz);
  const X = (x) => ((x - cam.cx) / umPx + W / 2) / dpr;
  const Y = (y) => (H / 2 - (y - cam.cy) / umPx) / dpr;
  return { left: X(x0), top: Y(y1), right: X(x1), bottom: Y(y0) };
}

/** Which side of the chip a block sits on, as a unit-ish vector for content to enter from. */
export function entrySide(center, special) {
  if (special) return [0, 0.2];
  const c = (v) => Math.max(-1, Math.min(1, v));
  return [c((center[0] - 950) / 260), c(-(center[1] - 950) / 260)];
}
