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

/**
 * One continuous flight from camera `from` to camera `to`, lifting on the way to at least `lzTop` (the whole chip
 * in view) when both ends are closer in. The zoom follows a single arc; the centre moves in proportion to the
 * view's width (so it travels while zoomed out and barely moves while zoomed in, and nothing slides). Returns
 * p (0..1, already eased) -> camera.
 */
export function arcPath(from, to, lzTop) {
  const mid = (from.lz + to.lz) / 2, lift = Math.max(0, lzTop - mid);
  const lzAt = (p) => lerp(from.lz, to.lz, p) + lift * Math.sin(Math.PI * p);
  const N = 96, cum = [0];
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.exp(lzAt((i - 0.5) / N)));
  const total = cum[N] || 1;
  return (p) => {
    const x = Math.min(1, Math.max(0, p)) * N, i = Math.min(N - 1, Math.floor(x));
    const k = lerp(cum[i], cum[i + 1], x - i) / total;
    return { cx: lerp(from.cx, to.cx, k), cy: lerp(from.cy, to.cy, k), lz: lzAt(p) };
  };
}

/** A block centred on screen, at a moderate zoom: where a page opens from (no landing text to make room for). */
export function pageCam([x0, y0, x1, y1], W, H) {
  const umPx = Math.max((x1 - x0) / (W * 0.36), (y1 - y0) / (H * 0.5));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, lz: Math.log(umPx) };
}

/** The whole die, fitted to the screen's own aspect (below a header `top` device px tall), centred. */
export function fitCam(W, H, top = 0) {
  const umPx = Math.max((1900 * 1.14) / W, (1900 * 1.14) / Math.max(1, H - top));
  return { cx: 950, cy: 950 + (top / 2) * umPx, lz: Math.log(umPx) };
}

/** The whole die where the landing shows it (scene 1: on the right, the text's side left free): page flights
 *  pull back to this before diving in, so the chip never slides across the screen. */
export function overviewCam(W, H) {
  const umPx = (1900 * 1.25) / H;
  return { cx: 950 - W * 0.19 * umPx, cy: 950, lz: Math.log(umPx) };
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

/** The package around the die (µm, die centre 950,950; z up, the die's top face at z = 0). */
export const PKG = { half: 2900, cavity: 1250, shelf: 1900, top: 260, shelfZ: -40, floorZ: -280, bottom: -1000 };

const smooth = (t) => t * t * (3 - 2 * t);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * The 3D camera. td = 1: the packaged chip seen at an angle, floating (pose: yaw / pitch offsets in
 * radians, bob in µm). td = 0: straight down on the die, exactly the 2D camera c2d (a plane parallel to
 * the image plane keeps its scale under perspective, so the die's top face matches the 2D render pixel for pixel).
 * Screen rays: dir = fwd * focal + right * (x - shift.x) + up * (y - shift.y), x / y in device px from the centre.
 */
export function orbitCam(td, c2d, W, H, pose = { yaw: 0, pitch: 0, bob: 0 }) {
  const e = smooth(clamp01(td));
  const upxC = Math.exp(c2d.lz), upxO = (5800 * 2.05) / H;
  const upx = Math.exp(lerp(c2d.lz, Math.log(upxO), e));
  const shift = [lerp((950 - c2d.cx) / upxC, W * 0.2, e), lerp((950 - c2d.cy) / upxC, -H * 0.03, e)];
  const elev = lerp(Math.PI / 2, 0.6 + pose.pitch, e);
  const yaw = lerp(0, -0.62 + pose.yaw, e);
  const D = Math.exp(lerp(Math.log(2e5), Math.log(17000), e));
  const T = [950, 950, lerp(0, -350 + pose.bob, e)];
  const dir = [Math.sin(yaw) * Math.cos(elev), -Math.cos(yaw) * Math.cos(elev), Math.sin(elev)];
  const fwd = dir.map((v) => -v), right = [Math.cos(yaw), Math.sin(yaw), 0];
  return { pos: T.map((v, i) => v + D * dir[i]), fwd, right, up: cross(right, fwd), focal: D / upx, shift, e,
    pkg: clamp01((e - 0.02) / 0.43) };
}
