// The chip stage: team 05's chip (v_ternary8) drawn in WebGL2, with current running along its wires.
// Textures are the shareable "abstracted" render (no foundry geometry; see docs/design/CHIP_STAGE.md).
//
// Load rules (the page must stay light):
//  - frames are drawn only while the landing page is showing or a transition is running; never behind a page
//  - nothing is drawn while the tab is hidden
//  - device-pixel ratio starts at ≤ 1.25 and steps down when frames run slow
//  - the die textures load first (enough for the intro); the core detail loads after, off the main thread
import { setYellowRoom } from "./yellow-room.mjs";
import { blockCam, clamp01, expoOut, heroCam, inOutCubic, inOutSine, lerp, screenRect, storyCam, waferAmount } from "./camera.mjs";

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes, uCenter, uActiveC, uRoot;
uniform float uUmPx, uTime, uOn, uActive, uActiveT, uHover, uSpecial, uWafer, uCoreReady, uLight;
uniform sampler2D uDieBase, uDieFlow, uCoreBase, uCoreFlow, uCoreMeta;
uniform vec3 uDie, uCore;
// the palette comes from the page's CSS (--chip-paper, --chip-ink, --chip-live, --chip-metal), so the render and the pages agree
uniform vec3 uPaper, uInk, uLive, uMetal;
uniform float uSheen, uYr, uGlow;   // uSheen: where the reflection band crosses the wafer (disc radii); uYr: the yellow
                                    // room (light theme only); uGlow: the wafer's violet glow
out vec4 o;
float modId(vec2 uv){ return floor(texture(uCoreMeta, uv).r * 255. / 30. + .5); }
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// a stream of pulses along one routing track: s = position along it, track = id across it
float pulses(float s, float track, float seed){
  float r1 = h1(track*1.31 + seed), r2 = h1(track*2.17 + seed*3.1), r3 = h1(track*.73 + seed*5.7), r4 = h1(track*4.1 + seed);
  if (r4 < .6) return 0.;
  float d = fract((s * (r3 < .5 ? -1. : 1.) - uTime * mix(16., 55., r1)) / mix(140., 620., r2) + r3) * mix(140., 620., r2);
  return exp(-d / 38.) * smoothstep(0., 9., d);
}
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 um = uCenter + (frag - uRes * .5) * uUmPx;
  vec2 duv = (um - uDie.xy) / uDie.z; duv.y = 1. - duv.y;
  vec2 cuv = (um - uCore.xy) / uCore.z; cuv.y = 1. - cuv.y;
  bool inDie = all(greaterThanEqual(duv, vec2(0.))) && all(lessThanEqual(duv, vec2(1.)));
  bool inCore = uCoreReady > .5 && all(greaterThan(cuv, vec2(.002))) && all(lessThan(cuv, vec2(.998)));
  vec3 paper = uPaper, bg = vec3(24., 40., 74.) / 255.;
  // outside the die: a deeper navy with a faint 100 µm grid, so the chip reads as an object on a stage
  vec3 outer = vec3(13., 22., 43.) / 255.;
  vec2 gl2 = abs(fract(um / 100. - .5) - .5) * 100.;
  outer += .028 * step(min(gl2.x, gl2.y), uUmPx * .6);
  vec3 col = outer, flow = vec3(0.);
  if (inDie) { col = texture(uDieBase, duv).rgb; flow = texture(uDieFlow, duv).rgb; }
  if (inCore) { col = texture(uCoreBase, cuv).rgb; flow = texture(uCoreFlow, cuv).rgb; }
  // the wafer: this die stepped across a 150 mm disc
  if (!inDie && uWafer > 0.) {
    float P = 1980., R = 75000.;
    vec2 rel = um - vec2(950.); float r = length(rel);
    vec3 w = outer;
    if (r < R && length(rel - vec2(0., -R)) > 2400.) {
      vec2 t0 = floor(um / P) * P, loc = um - t0;
      vec2 far = max(abs(t0 - 950.), abs(t0 + 1900. - 950.));
      w = mix(bg, vec3(.62, .68, .80), .16);
      if (length(far) < R - 3000. && loc.x < 1900. && loc.y < 1900.)
        w = textureLod(uDieBase, vec2(loc.x / 1900., 1. - loc.y / 1900.), max(0., log2(uUmPx / (1900. / 2048.)))).rgb;
      w += .035 * sin(atan(rel.y, rel.x) * 2. + r / 9000.);
    }
    w = mix(w, paper, (1. - smoothstep(0., 2.5 * uUmPx, abs(r - R))) * .6);
    col = mix(col, w, uWafer);
  }
  // the wafer catches the room light: a bright reflection band across the disc (it sweeps in as the wafer appears
  // and follows the pointer, like tilting a wafer in your hand), some dies glinting more than others (the pattern
  // works as a grating), and a lit rim. Colour comes later from the yellow-room filter (CSS), so here it is white.
  float sheen = 0., disc = 0.;
  if (uWafer > 0.) {
    vec2 relw = um - vec2(950.); float rw = length(relw);
    if (rw < 75000. && length(relw - vec2(0., -75000.)) > 2400.) {
      disc = uWafer;
      float t = dot(relw / 75000., normalize(vec2(.62, -1.))) - uSheen;
      float band = exp(-t * t / .0035) + .32 * exp(-t * t / .05);
      float g = .55 + .45 * h2(floor(um / 1980.) + 7.3);
      sheen = band * g + .5 * (1. - smoothstep(0., 1400., 75000. - rw));
    }
    sheen *= uWafer;
  }
  float id = 0., clk = 0., edge = 0.;
  if (inCore) {
    vec4 m = texture(uCoreMeta, cuv); id = floor(m.r * 255. / 30. + .5); clk = m.g;
    float e = uUmPx * 1.3 / uCore.z;
    edge = (modId(cuv + vec2(e, 0.)) != id || modId(cuv - vec2(e, 0.)) != id || modId(cuv + vec2(0., e)) != id || modId(cuv - vec2(0., e)) != id) ? 1. : 0.;
  }
  bool act = uActive > 0. && id == uActive;
  float keep = 1.;
  if (uSpecial == 1.) keep = mix(1., .25 + .75 * clk, uActiveT);
  if (uSpecial == 3.) keep = mix(1., all(greaterThan(um, vec2(330.))) && all(lessThan(um, vec2(1570.))) ? .3 : 1., uActiveT);
  float gain = uActive > 0. ? mix(1., act ? 1.25 : .22, uActiveT) : 1.;
  float pitch = max(.7, uUmPx * 2.);
  float ph = pulses(um.x, floor(um.y / pitch), 1.7), pv = pulses(um.y, floor(um.x / pitch), 7.3);
  float wire = flow.r * ph + flow.g * pv, glow = flow.b * max(ph, pv);
  float local = mod(uTime - length(um - uRoot) / 650., 3.);
  float beat = exp(-local / .55) * smoothstep(0., .35, local);
  float ang = (atan(um.y - uActiveC.y, um.x - uActiveC.x) + 3.14159) / 6.28318;
  float pen = act ? edge * step(ang, uActiveT * 1.02) : 0.;
  float hatch = act ? uActiveT * step(.88, fract((um.x + um.y) / 5.)) : 0.;
  float hov = (uActive == 0. && uHover > 0. && id == uHover) ? 1. : 0.;
  col *= .97;
  col *= uActive > 0. ? mix(1., act ? 1.1 : .4, uActiveT) : 1.;
  col = mix(bg, col, keep);
  // the copper layer of the render takes the metal colour of the palette
  float warm0 = clamp((col.r - col.b) * 4., 0., 1.);
  col = mix(col, uMetal * dot(col, vec3(.3, .59, .11)) / .42, warm0 * .9);
  vec3 copper = uLive, hot = mix(uLive, vec3(1.), .62);
  vec3 cur = gain * uOn * (mix(copper, hot, clamp(wire * 1.1 - .55, 0., 1.)) * wire * 1.6 + copper * glow * .22);
  vec3 tick = vec3(.78, .87, 1.) * clk * (beat * 1.15 + .08) * uOn * gain;
  vec3 mark = paper * pen * .9 + paper * .05 * hatch + hov * (paper * edge * .55 + paper * .04);
  float vig = smoothstep(1.25, .35, length((frag / uRes - vec2(.62, .5)) * vec2(1.2, 1.)));
  // a fine scribe line around the die
  vec2 de = min(abs(um - uDie.xy), abs(um - uDie.xy - uDie.z));
  float scribe = .16 * step(min(de.x, de.y), uUmPx * .8) * float(all(greaterThan(um, uDie.xy - 6.)) && all(lessThan(um, uDie.xy + uDie.z + 6.)));
  if (uLight < .5) {
    col += cur + tick + mark + paper * scribe + vec3(.92, .9, 1.) * sheen * .6;   // a cooler, softer band so the violet reads
    col = mix(outer * .9, col, .35 + .65 * vig);
    col += (h2(frag) - .5) * .035;
  } else {
    // light: the same chip as a drawing, navy ink on paper. Brightness over the stage becomes ink, the copper
    // layer stays copper, the current is laid on as deep copper ink and the clock tick as blue ink.
    vec3 ink = uInk, copperInk = uMetal, live = uLive, clkInk = vec3(.16, .32, .78);
    float L = dot(col, vec3(.3, .59, .11)), L0 = dot(outer, vec3(.3, .59, .11));
    float k = smoothstep(L0 - .005, L0 + .42, L);
    float warm = clamp((col.r - col.b) * 4., 0., 1.);
    vec3 lc = mix(paper, ink, pow(k, 1.5) * .92);          // mid-tones (cell fills) stay light, lines go to ink
    lc = mix(lc, copperInk, warm * k * .9);
    lc = mix(lc, live, clamp(max(cur.r, cur.g) * 2.2, 0., 1.));
    lc = mix(lc, clkInk, clamp(dot(tick, vec3(.33)) * 1.3, 0., 1.) * .85);
    lc = mix(lc, ink, clamp(dot(mark, vec3(.33)) * 1.2, 0., 1.));
    lc = mix(lc, ink, scribe * 2.5);
    // under the room light the wafer is a mid-tone mirror on paper: darken the disc a little so the band reads
    lc = mix(lc, ink, .24 * disc);
    lc = mix(lc, vec3(1.), clamp(sheen, 0., 1.) * .9);
    col = mix(paper * .99, lc, .45 + .55 * vig);
    col += (h2(frag) - .5) * .02;
  }
  // the yellow room: the render takes the filter itself (the page gets the same through CSS) ...
  col *= mix(vec3(1.), vec3(.98, .94, .49), uYr);
  // ... and then the wafer's thin films (oxide, resist) throw a faint violet interference glow that drifts and
  // breathes, strongest beside the reflection band. Added after the filter, so it stays violet.
  if (uGlow > 0. && disc > 0.) {
    vec2 rel2 = (um - vec2(950.)) / 75000.;
    float rr = length(rel2), ang = atan(rel2.y, rel2.x);
    float tb = dot(rel2, normalize(vec2(.62, -1.))) - uSheen;
    float nearBand = exp(-tb * tb / .03);
    float film = .5 + .5 * sin(rr * 9. - uTime * .55 + ang * 2. + sin(uTime * .21) * 2.);   // whole-number turns: no seam where the angle wraps
    float breathe = .78 + .22 * sin(uTime * .85);
    vec3 violet = mix(vec3(.50, .34, .98), vec3(.84, .40, .90), film);
    // dark (no yellow room): the glow is the wafer's colour on the navy stage, so it is stronger and wider
    float amt = uLight > .5 ? (.07 + .34 * nearBand) * .8 : (.16 + .62 * nearBand);
    col += violet * amt * film * breathe * disc * uGlow;
  }
  o = vec4(col, 1.);
}`;

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Whether this browser should run the stage at all (else the page shows a still image). */
export function chipStageSupported() {
  if (typeof window === "undefined") return false;
  const conn = navigator.connection;
  if (conn && conn.saveData) return false;
  if (!matchMedia("(min-width: 900px) and (pointer: fine)").matches) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export async function createChipEngine(canvas, { base = "/chip" } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "default" });
  if (!gl) return null;
  const data = await (await fetch(`${base}/chip.json`)).json();
  const reduce = reduceMotion();

  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uni = new Map();
  const U = (n) => (uni.has(n) ? uni.get(n) : (uni.set(n, gl.getUniformLocation(prog, n)), uni.get(n)));

  const textures = [];
  function texture(unit, source, nearest) {
    const t = textures[unit] ?? (textures[unit] = gl.createTexture());
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([24, 40, 74]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (nearest || !source) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const ext = gl.getExtension("EXT_texture_filter_anisotropic");
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
  }
  const bitmap = async (name) => createImageBitmap(await (await fetch(`${base}/${name}`)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  for (let i = 0; i < 5; i++) texture(i, null);
  ["uDieBase", "uDieFlow", "uCoreBase", "uCoreFlow", "uCoreMeta"].forEach((n, i) => gl.uniform1i(U(n), i));
  gl.uniform3f(U("uDie"), data.die.x0, data.die.y0, data.die.size);
  gl.uniform3f(U("uCore"), data.core.x0, data.core.y0, data.core.size);
  gl.uniform2f(U("uRoot"), ...data.clockRoot);
  gl.uniform1f(U("uCoreReady"), 0);

  // ---- state ----
  let dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  let mode = "home", story = 0, hover = 0, held = 0, rafId = 0, destroyed = false;
  let cam = null, flight = null, active = null, focusT = 0, focusRate = 1 / 30, dive = 0, diveTarget = 0;
  let onAt = Infinity, introAt = null;
  const pointer = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5 };
  const t0 = performance.now();
  let slow = 0, lastNow = 0;

  function resize() {
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize();
  const onResize = () => { resize(); kick(); };
  const onPointer = (e) => { pointer.x = e.clientX / innerWidth; pointer.y = e.clientY / innerHeight; };
  const onVisible = () => kick();
  addEventListener("resize", onResize);
  addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisible);

  const homeCam = (t, W, H) => {
    const k = reduce ? 1 : introAt === null ? 0 : expoOut(clamp01((t - introAt - 0.4) / 4.2));
    return storyCam(heroCam(k, t, W, H, { x: pointer.sx, y: pointer.sy }), story, W, H);
  };
  const wanted = () => !destroyed && !document.hidden && (mode === "home" || flight || held > 0);

  // palette: CSS colours → linear-ish 0..1 vec3 (the browser normalises any CSS colour through a 2D context)
  const probe = document.createElement("canvas").getContext("2d");
  const rgb = (v, fallback) => {
    probe.fillStyle = "#000"; probe.fillStyle = (v || "").trim() || fallback;
    const m = probe.fillStyle.match(/^#([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
    const r = probe.fillStyle.match(/[\d.]+/g) || [0, 0, 0];
    return [r[0] / 255, r[1] / 255, r[2] / 255];
  };
  let palette;
  const readPalette = () => {
    const cs = getComputedStyle(document.documentElement);
    palette = {
      paper: rgb(cs.getPropertyValue("--chip-paper"), "#f3f4f2"), ink: rgb(cs.getPropertyValue("--chip-ink-c"), "#1b2d52"),
      live: rgb(cs.getPropertyValue("--chip-live"), "#f5c542"), metal: rgb(cs.getPropertyValue("--chip-metal"), "#857548"),
    };
  };
  readPalette();
  const paletteWatch = new MutationObserver(readPalette);
  paletteWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style", "class"] });

  function frame(now) {
    rafId = 0;
    if (!wanted()) return;
    // slow frames → fewer pixels (never below 0.75)
    if (lastNow) {
      const dt = now - lastNow;
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 50 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.25); resize(); slow = 0; }
    }
    lastNow = now;
    const t = (now - t0) / 1000, W = canvas.width, H = canvas.height;
    pointer.sx += (pointer.x - pointer.sx) * 0.04; pointer.sy += (pointer.y - pointer.sy) * 0.04;
    const home = homeCam(t, W, H);
    if (flight) {
      const s = clamp01((now - flight.start) / flight.dur), e = flight.dur < 1300 ? inOutSine(s) : inOutCubic(s);
      const to = flight.to ? blockCam(flight.to.bbox, W, H) : home;
      const dist = Math.hypot(to.cx - flight.from.cx, to.cy - flight.from.cy) / Math.exp(Math.max(flight.from.lz, to.lz)) / H;
      const bump = Math.min(0.9, dist * 0.9) * Math.sin(Math.PI * s);
      cam = { cx: lerp(flight.from.cx, to.cx, e), cy: lerp(flight.from.cy, to.cy, e), lz: lerp(flight.from.lz, to.lz, e) + bump };
      if (s >= 1) { const f = flight; flight = null; f.done(); }
    } else cam = active ? blockCam(active.bbox, W, H) : home;
    dive += (diveTarget - dive) * 0.05;
    if (active && !flight) cam = { ...cam, lz: cam.lz - 1.1 * dive };
    focusT = active && !flight ? Math.min(1, focusT + focusRate) : flight && flight.to ? 0 : Math.max(0, focusT - 1 / 20);
    for (const w of waiters.splice(0)) {
      if (w.test()) w.resolve();
      else waiters.push(w);
    }

    gl.uniform2f(U("uRes"), W, H); gl.uniform2f(U("uCenter"), cam.cx, cam.cy); gl.uniform1f(U("uUmPx"), Math.exp(cam.lz));
    gl.uniform1f(U("uTime"), reduce ? 7 : t);
    gl.uniform1f(U("uOn"), reduce ? 0.7 : clamp01((t - onAt) / 1.5));
    const wafer = active || flight ? 0 : waferAmount(story);
    gl.uniform1f(U("uWafer"), wafer);
    // the band sweeps in from the edge as the wafer appears, then drifts and follows the pointer
    gl.uniform1f(U("uSheen"), -1.3 + 1.25 * wafer + .18 * Math.sin(t * .2) + (pointer.sx - .5) * .7);
    // the wafer's violet glow in both themes; the yellow room only in the light theme (dark keeps its navy)
    const yr = document.documentElement.dataset.theme === "light" ? wafer : 0;
    gl.uniform1f(U("uYr"), yr); gl.uniform1f(U("uGlow"), wafer);
    setYellowRoom(yr);
    gl.uniform1f(U("uActive"), active ? active.id : 0);
    gl.uniform1f(U("uSpecial"), active ? active.special || 0 : 0);
    gl.uniform1f(U("uActiveT"), active && !flight ? focusT : 0);
    gl.uniform1f(U("uHover"), hover);
    gl.uniform3f(U("uPaper"), ...palette.paper); gl.uniform3f(U("uInk"), ...palette.ink);
    gl.uniform3f(U("uLive"), ...palette.live); gl.uniform3f(U("uMetal"), ...palette.metal);
    gl.uniform1f(U("uLight"), document.documentElement.dataset.theme === "light" ? 1 : 0);   // follows the theme toggle
    if (active) gl.uniform2f(U("uActiveC"), ...active.center);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    rafId = requestAnimationFrame(frame);
  }
  function kick() { if (!rafId && wanted()) rafId = requestAnimationFrame(frame); }

  const waiters = [];
  const until = (test) => new Promise((resolve) => { waiters.push({ test, resolve }); kick(); });

  // ---- textures: die first, the core when the browser is idle ----
  const [dieBase, dieFlow] = await Promise.all([bitmap("die-base.webp"), bitmap("die-flow.webp")]);
  texture(0, dieBase); texture(1, dieFlow); dieBase.close(); dieFlow.close();
  onAt = (performance.now() - t0) / 1000 + 0.6;
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 200));
  idle(async () => {
    const [cb, cf, cm] = await Promise.all([bitmap("core-base.webp"), bitmap("core-flow.webp"), bitmap("core-meta.webp")]);
    if (destroyed) return;
    texture(2, cb); texture(3, cf); texture(4, cm, true); cb.close(); cf.close(); cm.close();
    gl.uniform1f(U("uCoreReady"), 1);
  });

  const api = {
    modules: data.modules,
    /** "home": the landing (draws continuously); "page": a page covers the stage (draws only while held). */
    setMode(m) {
      mode = m;
      if (m === "home" && introAt === null) introAt = (performance.now() - t0) / 1000;
      kick();
    },
    setStory(s) { story = s; },
    setHover(id) { hover = id || 0; },
    /** keep drawing during a transition even when not on the landing page */
    hold(on) { held = Math.max(0, held + (on ? 1 : -1)); kick(); },
    /** Fly to a block; resolves once its border has been drawn. */
    async flyTo(block, { fast = false } = {}) {
      api.hold(true);
      try {
        focusRate = fast ? 1 / 18 : 1 / 30;
        if (!cam) await until(() => !!cam);
        active = block; focusT = 0; diveTarget = 0;
        await new Promise((done) => { flight = { from: { ...cam }, to: block, start: performance.now(), dur: reduce ? 1 : fast ? 1150 : 1400, done }; kick(); });
        await until(() => focusT >= 1);
      } finally { api.hold(false); }
    },
    /** Back to the landing view. */
    async flyHome() {
      api.hold(true);
      try {
        active = null; diveTarget = 0;
        if (!cam) return;
        await new Promise((done) => { flight = { from: { ...cam }, to: null, start: performance.now(), dur: reduce ? 1 : 1400, done }; kick(); });
      } finally { api.hold(false); }
    },
    /** Arrive at a block without flying (a page was opened directly). */
    placeAt(block) { active = block; focusT = 1; dive = diveTarget = 1; },
    setDive(on) { diveTarget = on ? 1 : 0; kick(); },
    /** The block's box in CSS pixels under the current camera. */
    rect(block) {
      if (!cam) return null;
      return screenRect(block.bbox, cam, canvas.width, canvas.height, canvas.width / innerWidth);
    },
    destroy() {
      destroyed = true;
      paletteWatch.disconnect();
      setYellowRoom(0);
      if (rafId) cancelAnimationFrame(rafId);
      removeEventListener("resize", onResize); removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisible);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
  kick();
  return api;
}
