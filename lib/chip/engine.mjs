// The chip stage: team 05's chip (v_ternary8) drawn in WebGL2, with current running along its wires.
// Textures are the shareable "abstracted" render (no foundry geometry; see docs/design/CHIP_STAGE.md).
//
// Load rules (the page must stay light):
//  - frames are drawn only while the landing page is showing or a transition is running; never behind a page
//  - nothing is drawn while the tab is hidden
//  - device-pixel ratio starts at ≤ 1.25 and steps down when frames run slow
//  - the die textures load first (enough for the intro); the core detail loads after, off the main thread
import { clamp01, expoOut, fitCam, heroCam, inOutCubic, inOutSine, lerp, orbitCam, overviewCam, pageCam, arcPath, screenRect, storyCam, waferAmount } from "./camera.mjs";

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes, uCenter, uActiveC, uRoot;
uniform float uUmPx, uTime, uOn, uActive, uActiveT, uHover, uSpecial, uWafer, uCoreReady;
uniform sampler2D uDieBase, uDieFlow, uCoreBase, uCoreFlow, uCoreMeta, uMark;
uniform vec3 uDie, uCore;
uniform vec4 uRing;    // a drawn rectangle around blocks without a clean outline (x0, y0, x1, y1); zero: none
uniform vec2 uSplit;   // a page that has half a block: (y, side) — side > 0 the half above y, < 0 below; 0: the whole block
// the palette comes from the page's CSS (--chip-paper, --chip-ink, --chip-live, --chip-metal), so the render and the pages agree
uniform vec3 uPaper, uInk, uLive, uMetal;
uniform float uSheen, uGlow;   // uSheen: where the reflection band crosses the wafer (disc radii); uGlow: its violet glow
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
// the flat render at chip point um, upx µm per device pixel
vec3 chip2d(vec2 frag, vec2 um, float upx){
  vec2 duv = (um - uDie.xy) / uDie.z; duv.y = 1. - duv.y;
  vec2 cuv = (um - uCore.xy) / uCore.z; cuv.y = 1. - cuv.y;
  bool inDie = all(greaterThanEqual(duv, vec2(0.))) && all(lessThanEqual(duv, vec2(1.)));
  bool inCore = uCoreReady > .5 && all(greaterThan(cuv, vec2(.002))) && all(lessThan(cuv, vec2(.998)));
  vec3 paper = uPaper, bg = vec3(24., 40., 74.) / 255.;
  // outside the die: a deeper navy with a faint 100 µm grid, so the chip reads as an object on a stage
  vec3 outer = vec3(13., 22., 43.) / 255.;
  vec2 gl2 = abs(fract(um / 100. - .5) - .5) * 100.;
  outer += .028 * step(min(gl2.x, gl2.y), upx * .6);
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
        w = textureLod(uDieBase, vec2(loc.x / 1900., 1. - loc.y / 1900.), max(0., log2(upx / (1900. / 2048.)))).rgb;
      w += .035 * sin(atan(rel.y, rel.x) * 2. + r / 9000.);
    }
    w = mix(w, paper, (1. - smoothstep(0., 2.5 * upx, abs(r - R))) * .6);
    col = mix(col, w, uWafer);
  }
  // the wafer catches the room light: a bright reflection band across the disc (it sweeps in as the wafer appears
  // and follows the pointer, like tilting a wafer in your hand), some dies glinting more than others (the pattern
  // works as a grating), and a lit rim.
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
    float e = upx * 1.3 / uCore.z;
    edge = (modId(cuv + vec2(e, 0.)) != id || modId(cuv - vec2(e, 0.)) != id || modId(cuv + vec2(0., e)) != id || modId(cuv - vec2(0., e)) != id) ? 1. : 0.;
  }
  bool act = uActive > 0. && id == uActive && (uSplit.y == 0. || (um.y - uSplit.x) * uSplit.y > 0.);
  if (act && uSplit.y != 0. && abs(um.y - uSplit.x) < upx * 1.3) edge = 1.;   // the cut gets a border too
  float ring = 0.;
  if (uActive > 0. || uSpecial > 0.) if (uRing.z > uRing.x) {
    vec2 d = min(um - uRing.xy, uRing.zw - um);
    float w = upx * 1.6, inside = step(-w, min(d.x, d.y));
    ring = inside * step(min(d.x, d.y), w);
    if (inside > 0. && (uSpecial > 0. || id == uActive)) act = true;   // the ringed area is what lights up
  }
  float keep = 1.;
  if (uSpecial == 1.) keep = mix(1., .25 + .75 * clk, uActiveT);
  if (uSpecial == 3.) keep = mix(1., all(greaterThan(um, vec2(330.))) && all(lessThan(um, vec2(1570.))) ? .3 : 1., uActiveT);
  bool sel = uActive > 0. || uSpecial > 0.;   // a block is selected (a module, or a special one: id 0)
  float gain = sel ? mix(1., act ? 1.25 : .22, uActiveT) : 1.;
  float pitch = max(.7, upx * 2.);
  float ph = pulses(um.x, floor(um.y / pitch), 1.7), pv = pulses(um.y, floor(um.x / pitch), 7.3);
  float wire = flow.r * ph + flow.g * pv, glow = flow.b * max(ph, pv);
  float local = mod(uTime - length(um - uRoot) / 650., 3.);
  float beat = exp(-local / .55) * smoothstep(0., .35, local);
  float ang = (atan(um.y - uActiveC.y, um.x - uActiveC.x) + 3.14159) / 6.28318;
  float pen = max(act ? edge : 0., ring) * step(ang, uActiveT * 1.02);
  float hatch = act ? uActiveT * step(.88, fract((um.x + um.y) / 5.)) : 0.;
  float hov = (uActive == 0. && uHover > 0. && id == uHover) ? 1. : 0.;
  col *= .97;
  col *= sel ? mix(1., act ? 1.1 : .4, uActiveT) : 1.;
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
  float scribe = .16 * step(min(de.x, de.y), upx * .8) * float(all(greaterThan(um, uDie.xy - 6.)) && all(lessThan(um, uDie.xy + uDie.z + 6.)));
  col += cur + tick + mark + paper * scribe + vec3(.92, .9, 1.) * sheen * .6;   // a cooler, softer band so the violet reads
  col = mix(outer * .9, col, .35 + .65 * vig);
  col += (h2(frag) - .5) * .035;
  // the wafer's thin films (oxide, resist) throw a violet interference glow that drifts and breathes,
  // strongest beside the reflection band
  if (uGlow > 0. && disc > 0.) {
    vec2 rel2 = (um - vec2(950.)) / 75000.;
    float rr = length(rel2), ang = atan(rel2.y, rel2.x);
    float tb = dot(rel2, normalize(vec2(.62, -1.))) - uSheen;
    float nearBand = exp(-tb * tb / .03);
    float film = .5 + .5 * sin(rr * 9. - uTime * .55 + ang * 2. + sin(uTime * .21) * 2.);   // whole-number turns: no seam where the angle wraps
    float breathe = .78 + .22 * sin(uTime * .85);
    vec3 violet = mix(vec3(.50, .34, .98), vec3(.84, .40, .90), film);
    float amt = .16 + .62 * nearBand;
    col += violet * amt * film * breathe * disc * uGlow;
  }
  return col;
}

// ---- the packaged chip in 3D (the landing's first scene) --------------------------------------------------
// An open-cavity ceramic package: a dark alumina body with a stepped cavity, a gold-plated die-attach floor,
// gold bond fingers on the shelf, a gold seal ring, gold castellations down the sides; the die sits on the
// floor and 25 µm gold wires loop from its 28 pads to the fingers. Ray-traced (boxes + capsules), so the
// die's top face is the flat render itself.
uniform float uTD, uFocal, uPkg, uE;
uniform vec3 uCamPos, uCamR, uCamU, uCamF;
uniform vec2 uShift;
const float C = 950., HALF = 2900., CAV = 1250., SHELF = 1900., TOPZ = 260., SHZ = -40., FLZ = -280., BOT = -1000.;

bool boxHit(vec3 ro, vec3 inv, vec3 b0, vec3 b1, inout float best, inout vec3 nrm, inout float id, float bid){
  vec3 t0 = (b0 - ro) * inv, t1 = (b1 - ro) * inv, tn = min(t0, t1), tf = max(t0, t1);
  float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z);
  if (a > b || a <= 0. || a >= best) return false;
  best = a; id = bid;
  nrm = a == tn.x ? vec3(-sign(inv.x), 0., 0.) : a == tn.y ? vec3(0., -sign(inv.y), 0.) : vec3(0., 0., -sign(inv.z));
  return true;
}
bool boxSpan(vec3 ro, vec3 inv, vec3 b0, vec3 b1, out float a){
  vec3 t0 = (b0 - ro) * inv, t1 = (b1 - ro) * inv, tn = min(t0, t1), tf = max(t0, t1);
  a = max(max(tn.x, tn.y), tn.z); float b = min(min(tf.x, tf.y), tf.z);
  return a <= b && b > 0.;
}
// ray / capsule (Quilez)
float capsule(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float r){
  vec3 ba = pb - pa, oa = ro - pa;
  float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
  float a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba, h = b * b - a * c;
  if (h >= 0.) {
    float t = (-b - sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0. && y < baba) return t;
    vec3 oc = y <= 0. ? oa : ro - pb; b = dot(rd, oc); c = dot(oc, oc) - r * r; h = b * b - c;
    if (h > 0.) return -b - sqrt(h);
  }
  return -1.;
}
vec3 bez(vec3 a, vec3 b, vec3 c, float t){ return mix(mix(a, b, t), mix(b, c, t), t); }
// the wires of one side (outward normal nv), tested from a local origin for precision
void wires(vec3 ro, vec3 rd, vec2 nv, inout float best, inout vec3 nrm, inout float id){
  vec2 tg = vec2(-nv.y, nv.x);
  vec3 b0 = min(vec3(C + nv * 760. - abs(tg) * 820., -80.), vec3(C + nv * 1580. + abs(tg) * 820., 380.));
  vec3 b1 = max(vec3(C + nv * 760. - abs(tg) * 820., -80.), vec3(C + nv * 1580. + abs(tg) * 820., 380.));
  float ta;
  if (!boxSpan(ro, 1. / rd, b0, b1, ta)) return;
  ta = max(ta, 0.);
  if (ta >= best) return;
  vec3 o2 = ro + rd * ta;
  float foot = ta / uFocal, r = max(12.5, foot * .9);
  for (int i = 0; i < 7; i++) {
    float u = (float(i) - 3.);
    vec3 p0 = vec3(C + nv * 810. + tg * u * 134.5, 6.);
    vec3 p2 = vec3(C + nv * 1500. + tg * u * 205., SHZ + 5.);
    vec3 p1 = mix(p0, p2, .25) + vec3(0., 0., 300.);
    vec3 q = p0;
    for (int k = 1; k <= 8; k++) {
      vec3 nq = bez(p0, p1, p2, float(k) / 8.);
      float t = capsule(o2, rd, q, nq, r);
      if (t > 0. && ta + t < best) {
        best = ta + t; id = 6.;
        vec3 hp = o2 + rd * t, ba = nq - q;
        nrm = normalize(hp - (q + ba * clamp(dot(hp - q, ba) / dot(ba, ba), 0., 1.)));
      }
      q = nq;
    }
    float tb = capsule(o2, rd, p0, p0 + vec3(0., 0., 1.), r * 2.2);   // the ball bond on the pad
    if (tb > 0. && ta + tb < best) { best = ta + tb; id = 6.; nrm = normalize(o2 + rd * tb - p0); }
  }
}
vec3 env(vec3 d){   // a studio: a dark room, a big soft box above-left, a cool rim light
  vec3 c = mix(vec3(.015, .02, .045), vec3(.09, .12, .2), smoothstep(-.3, .7, d.z));
  c += vec3(1.7) * smoothstep(.8, .96, dot(d, normalize(vec3(-.4, .3, .86))));
  c += vec3(.45, .55, .9) * .7 * smoothstep(.55, .9, dot(d, normalize(vec3(.85, -.45, .25))));
  return c;
}
vec3 gold(vec3 n, vec3 rd, float rough){
  vec3 r = reflect(rd, n), F0 = vec3(1., .77, .34);
  vec3 sharp = env(r), soft = env(normalize(r + n * rough));
  float f = pow(1. - max(dot(n, -rd), 0.), 5.);
  return mix(F0, vec3(1.), f) * mix(sharp, soft, .6) * 1.1 + F0 * (.16 + .3 * max(n.z, 0.));
}
vec3 ceramic(vec3 n, vec3 rd, vec3 L){
  vec3 alb = vec3(.115, .113, .122);
  float f = .04 + .96 * pow(1. - max(dot(n, -rd), 0.), 5.);
  return alb * (.35 + 1.4 * max(dot(n, L), 0.)) + f * env(reflect(rd, n)) * .35;
}

vec3 stage(vec2 frag, vec2 um, float upx){   // the empty stage behind the package (the 2D render's outer field)
  vec3 outer = vec3(13., 22., 43.) / 255.;
  vec2 g = abs(fract(um / 100. - .5) - .5) * 100.;
  outer += .028 * step(min(g.x, g.y), upx * .6) * (1. - uE);
  float vig = smoothstep(1.25, .35, length((frag / uRes - vec2(.62, .5)) * vec2(1.2, 1.)));
  vec3 c = mix(outer * .9, outer, .35 + .65 * vig);
  // a soft halo behind the floating package, like a studio backlight: near-white, breathing slowly
  vec2 hc = uRes * .5 + uShift; float R = uRes.y * .46;
  float r2 = dot(frag - hc, frag - hc) / (R * R);
  float breathe = .88 + .12 * sin(uTime * .6);
  c += (vec3(.86, .89, 1.) * exp(-r2 * 1.7) * .13 + vec3(.62, .68, .9) * exp(-r2 * .5) * .045) * breathe * uE;
  return c + (h2(frag) - .5) * .035;
}

vec3 scene3d(vec2 frag){
  vec2 px = frag - uRes * .5 - uShift;
  vec3 rd = normalize(uCamF * uFocal + uCamR * px.x + uCamU * px.y);
  rd += vec3(1e-7);
  vec3 ro = uCamPos, inv = 1. / rd;
  vec2 um2 = uCenter + (frag - uRes * .5) * uUmPx;
  vec3 bgc = stage(frag, um2, uUmPx);
  float best = 1e12, id = 0.; vec3 n = vec3(0.);
  boxHit(ro, inv, vec3(0., 0., FLZ), vec3(1900., 1900., 0.), best, n, id, 1.);
  if (uPkg > 0.) {
    boxHit(ro, inv, vec3(C - HALF, C - HALF, BOT), vec3(C + HALF, C + HALF, FLZ), best, n, id, 2.);
    boxHit(ro, inv, vec3(C - HALF, C + CAV, FLZ), vec3(C + HALF, C + HALF, SHZ), best, n, id, 3.);
    boxHit(ro, inv, vec3(C - HALF, C - HALF, FLZ), vec3(C + HALF, C - CAV, SHZ), best, n, id, 3.);
    boxHit(ro, inv, vec3(C + CAV, C - CAV, FLZ), vec3(C + HALF, C + CAV, SHZ), best, n, id, 3.);
    boxHit(ro, inv, vec3(C - HALF, C - CAV, FLZ), vec3(C - CAV, C + CAV, SHZ), best, n, id, 3.);
    boxHit(ro, inv, vec3(C - HALF, C + SHELF, SHZ), vec3(C + HALF, C + HALF, TOPZ), best, n, id, 4.);
    boxHit(ro, inv, vec3(C - HALF, C - HALF, SHZ), vec3(C + HALF, C - SHELF, TOPZ), best, n, id, 4.);
    boxHit(ro, inv, vec3(C + SHELF, C - SHELF, SHZ), vec3(C + HALF, C + SHELF, TOPZ), best, n, id, 4.);
    boxHit(ro, inv, vec3(C - HALF, C - SHELF, SHZ), vec3(C - SHELF, C + SHELF, TOPZ), best, n, id, 4.);
    wires(ro, rd, vec2(0., 1.), best, n, id);
    wires(ro, rd, vec2(0., -1.), best, n, id);
    wires(ro, rd, vec2(1., 0.), best, n, id);
    wires(ro, rd, vec2(-1., 0.), best, n, id);
  }
  if (id == 0.) return bgc;
  vec3 p = ro + rd * best, L = normalize(vec3(-.45, .35, .82));
  vec2 d = p.xy - C; float md = max(abs(d.x), abs(d.y));
  vec3 col;
  if (id == 1. && n.z > .5) {
    // the die's top face: the flat render, under glass passivation (a soft reflection, a thin-film tint)
    float foot = best / uFocal;
    col = chip2d(frag, p.xy, foot);
    float nv = max(dot(n, -rd), 0.), f = .04 + .96 * pow(1. - nv, 5.);
    vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + 2.2 * nv + p.x / 4000.));
    col += uE * (f * env(reflect(rd, n)) * .55 + film * .05 * (1. - nv * .6));
    return col;
  }
  if (id == 1.) col = vec3(.16, .17, .2) * (.3 + max(dot(n, L), 0.)) + .3 * env(reflect(rd, n));   // silicon edge
  else if (id == 6.) col = gold(n, rd, .25);
  else {
    bool outerFace = abs(abs(d.x) - HALF) < 1. && n.z == 0. || abs(abs(d.y) - HALF) < 1. && n.z == 0.;
    col = ceramic(n, rd, L);
    if (n.z > .5) {
      if (p.z > TOPZ - 1.) {   // the seal ring, and the laser marking on the front rim
        if (md > 2040. && md < 2240.) col = gold(n, rd, .35);
        vec2 mu = vec2((d.x + 1800.) / 3600., 1. - (d.y + 2830.) / 540.);
        if (all(greaterThan(mu, vec2(0.))) && all(lessThan(mu, vec2(1.)))) col = mix(col, vec3(.5, .5, .53) * (.6 + .6 * max(dot(n, L), 0.)), texture(uMark, mu).r * .92);
      } else if (p.z > SHZ - 1.) {   // the bond shelf: fingers, a little shade under the rim
        float along = abs(d.x) > abs(d.y) ? d.y : d.x;
        float k = clamp(floor(along / 205. + .5), -3., 3.);
        if (md > 1300. && md < 1840. && abs(along - k * 205.) < 52.) col = gold(n, rd, .3);
        col *= mix(.55, 1., smoothstep(0., 260., SHELF - md));
      } else {   // the die-attach floor
        col = gold(n, rd, .5) * .8;
        col *= mix(.5, 1., smoothstep(0., 240., CAV - md)) * mix(.45, 1., smoothstep(0., 110., md - 950.));
      }
    } else if (outerFace) {   // castellations
      float along = abs(n.x) > .5 ? d.y : d.x;
      float k = clamp(floor(along / 520. + .5), -5., 5.);
      if (abs(along - k * 520.) < 100. && p.z > BOT + 60.) col = gold(n, rd, .3);
    }
  }
  {
    float foot = best / uFocal, w = foot * 1.6 + 6.;
    float e1 = n.z > .5 ? min(abs(md - HALF), min(abs(md - SHELF), abs(md - CAV)))
                        : min(abs(p.z - TOPZ), min(abs(p.z - SHZ), abs(p.z - BOT)));
    if (id != 6.) col += vec3(.5, .52, .6) * .22 * (1. - smoothstep(0., w, e1));
  }
  vec3 behind = bgc;
  if (uPkg < 1. && rd.z < 0.) {
    vec3 q = ro + rd * (-ro.z / rd.z);
    if (all(greaterThanEqual(q.xy, vec2(0.))) && all(lessThanEqual(q.xy, vec2(1900.)))) behind = chip2d(frag, q.xy, -ro.z / rd.z / uFocal);
  }
  return mix(behind, col, uPkg);
}

void main(){
  vec2 frag = gl_FragCoord.xy;
  if (uTD <= 0.) { o = vec4(chip2d(frag, uCenter + (frag - uRes * .5) * uUmPx, uUmPx), 1.); return; }
  o = vec4(scene3d(frag), 1.);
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

/** @param {HTMLCanvasElement} canvas
 *  @param {{ base?: string, onReady?: (() => void) | null }} options */
export async function createChipEngine(canvas, { base = "/chip", onReady = null } = {}) {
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
  // twoChannel: data that only needs .r/.g (the module map: module id, clock), stored as RG8 (2 bytes a pixel,
  // not the 4 an RGB upload takes on the GPU)
  function texture(unit, source, nearest, twoChannel = false) {
    const t = textures[unit] ?? (textures[unit] = gl.createTexture());
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    if (source && twoChannel) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, source);
    else if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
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
  for (let i = 5; i < 6; i++) texture(i, null);
  ["uDieBase", "uDieFlow", "uCoreBase", "uCoreFlow", "uCoreMeta", "uMark"].forEach((n, i) => gl.uniform1i(U(n), i));
  let texturesReady = false;
  // the package marking, drawn once the page fonts are in: the uniform SSC wordmark and the part line
  document.fonts.ready.then(() => {
    if (destroyed) return;
    const mc = document.createElement("canvas"); mc.width = 1600; mc.height = 240;
    const g = mc.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, mc.width, mc.height);
    g.strokeStyle = g.fillStyle = "#fff"; g.lineCap = "round"; g.lineJoin = "round";
    g.save(); g.translate(40, 34); g.scale(1.6, 1.6); g.lineWidth = 8;
    const S = (x0, tail) => `M${x0 + 88} 8 H${x0 + 21} A21 21 0 0 0 ${x0} 29 A21 21 0 0 0 ${x0 + 21} 50 H${x0 + 67} A21 21 0 0 1 ${x0 + 88} 71 A21 21 0 0 1 ${x0 + 67} 92 H${tail}`;
    [S(48, 19), S(150, 152), "M353 8 H280 A26 26 0 0 0 254 34 V66 A26 26 0 0 0 280 92 H342"].forEach((d) => g.stroke(new Path2D(d)));
    g.lineWidth = 5; g.beginPath(); g.arc(8, 92, 7, 0, 7); g.stroke(); g.beginPath(); g.arc(364, 8, 7, 0, 7); g.stroke();
    g.restore();
    const tech = getComputedStyle(document.documentElement).getPropertyValue("--font-tech").trim() || "monospace";
    g.font = `600 50px ${tech}`; g.textBaseline = "middle";
    g.fillText("V_TERNARY8 \u00b7 SNU SEMICON", 720, 88);
    g.font = `500 36px ${tech}`; g.globalAlpha = .75;
    g.fillText("SSC CIRCUIT TEAM \u00b7 MYCHIP \u00b7 2026", 720, 158);
    texture(5, mc);
    kick();
  });
  gl.uniform3f(U("uDie"), data.die.x0, data.die.y0, data.die.size);
  gl.uniform3f(U("uCore"), data.core.x0, data.core.y0, data.core.size);
  gl.uniform2f(U("uRoot"), ...data.clockRoot);
  gl.uniform1f(U("uCoreReady"), 0);

  // ---- state ----
  let dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  // story: where the scroll is; shown: where the camera is. The camera starts with the scroll but takes its
  // own, longer time to zoom (a critically damped spring, settling in about 4.6 / STORY_W s).
  let shown = null, shownV = 0;
  const STORY_W = 3.1;
  let mode = "home", story = 0, hover = 0, held = 0, rafId = 0, destroyed = false;
  // focusDur: seconds to draw a block's border (time-based, so a slow frame never stretches it)
  let cam = null, flight = null, active = null, focusT = 0, focusDur = 0.5, dive = 0, diveTarget = 0;
  let parked = null;   // after a page -> page glide the camera stays where the glide ended (no zoom back)
  let onAt = Infinity, introAt = null;
  const pointer = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5 };
  // the floating package: drag to turn it (it coasts, then settles back), the pointer tilts it a little
  const spin = { yaw: 0, pitch: 0, vy: 0, vp: 0, drag: false, lx: 0, ly: 0, lt: 0, free: 0 };
  let td = 0;
  const t0 = performance.now();
  let slow = 0, lastNow = 0;

  function resize() {
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize();
  const onResize = () => { resize(); kick(); };
  const onPointer = (e) => {
    pointer.x = e.clientX / innerWidth; pointer.y = e.clientY / innerHeight;
    if (!spin.drag) return;
    const now = performance.now(), dt = Math.max(8, now - spin.lt);
    // grab-style: the package turns the way the hand moves (yaw turns the camera, so a drag to the right is -yaw)
    const dx = -(e.clientX - spin.lx) * 0.0065, dy = (e.clientY - spin.ly) * 0.0045;
    spin.yaw += dx; spin.pitch = Math.max(-0.45, Math.min(0.7, spin.pitch + dy));
    spin.vy = dx / dt * 1000; spin.vp = dy / dt * 1000; spin.lx = e.clientX; spin.ly = e.clientY; spin.lt = now;
  };
  const onDown = (e) => {
    if (mode !== "home" || flight || td < 0.5 || e.button !== 0 || e.clientX < innerWidth * 0.5) return;
    if (e.target instanceof Element && e.target.closest("a,button,input,select,textarea,label,header")) return;
    e.preventDefault();
    Object.assign(spin, { drag: true, lx: e.clientX, ly: e.clientY, lt: performance.now(), vy: 0, vp: 0 });
    document.documentElement.dataset.chipDrag = "1";
  };
  const onUp = () => { if (!spin.drag) return; spin.drag = false; spin.free = performance.now(); delete document.documentElement.dataset.chipDrag; };
  const onVisible = () => kick();
  addEventListener("resize", onResize);
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("pointerdown", onDown);
  addEventListener("pointerup", onUp); addEventListener("pointercancel", onUp);
  document.addEventListener("visibilitychange", onVisible);

  const homeCam = (t, W, H) => {
    const k = reduce ? 1 : introAt === null ? 0 : expoOut(clamp01((t - introAt - 0.4) / 4.2));
    return storyCam(heroCam(k, t, W, H, { x: pointer.sx, y: pointer.sy }), Math.max(1, shown ?? story), W, H);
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
    const step = lastNow ? Math.min(100, now - lastNow) : 16;
    if (shown === null || reduce) { shown = story; shownV = 0; }
    else {
      const dt = step / 1000;
      shownV += (STORY_W * STORY_W * (story - shown) - 2 * STORY_W * shownV) * dt;
      shown += shownV * dt;
      if (Math.abs(story - shown) < 0.002 && Math.abs(shownV) < 0.02) { shown = story; shownV = 0; }
    }
    if (lastNow) {
      const dt = now - lastNow;
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 50 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.25); resize(); slow = 0; }
    }
    lastNow = now;
    const t = (now - t0) / 1000, W = canvas.width, H = canvas.height;
    pointer.sx += (pointer.x - pointer.sx) * 0.04; pointer.sy += (pointer.y - pointer.sy) * 0.04;
    const home = homeCam(t, W, H);
    if (flight && flight.path) {   // a page flight: one continuous arc, no stop until the block
      const s = clamp01((now - flight.start) / flight.dur), e = inOutSine(s);
      cam = flight.path(e);
      td = (flight.td0 ?? 0) * (1 - clamp01(s / 0.55));
      if (s >= 1) { const f = flight; flight = null; f.done(); }
    } else if (flight) {
      const s = clamp01((now - flight.start) / flight.dur), e = flight.dur < 1300 ? inOutSine(s) : inOutCubic(s);
      const to = flight.cam ? flight.cam(W, H) : flight.to ? pageCam(flight.to.box ?? flight.to.bbox, W, H) : home;
      // a zoom keeps one point of the chip fixed on screen (the centre moves with the scale, not with time), so
      // the view pushes in or pulls back without sliding across the chip; only a flight at one scale pans,
      // with a small lift on the way
      const from = flight.from, zooms = Math.abs(to.lz - from.lz) > 0.3;
      const lz = lerp(from.lz, to.lz, e);
      const k = zooms ? (Math.exp(lz) - Math.exp(from.lz)) / (Math.exp(to.lz) - Math.exp(from.lz)) : e;
      const dist = Math.hypot(to.cx - from.cx, to.cy - from.cy) / Math.exp(Math.max(from.lz, to.lz)) / H;
      const bump = zooms || flight.cam || flight.keep || flight.flat ? 0 : Math.min(0.9, dist * 0.9) * Math.sin(Math.PI * s);
      cam = { cx: lerp(from.cx, to.cx, k), cy: lerp(from.cy, to.cy, k), lz: lz + bump };
      td = lerp(flight.td0 ?? 0, flight.td1 ?? 0, flight.td1 > 0 ? e : Math.min(1, s * 1.6));
      if (s >= 1) { const f = flight; flight = null; f.done(); }
    } else cam = active ? parked ?? pageCam(active.box ?? active.bbox, W, H) : home;
    if (!flight) td = mode === "home" && !active ? 1 - clamp01(shown ?? story) : 0;
    dive += (diveTarget - dive) * 0.05;
    if (active && !flight && dive > 0.0005) {   // the page opening: push in on the block itself, which keeps its place
      const b = active.box ?? active.bbox, f = Math.exp(-1.1 * dive), bx = (b[0] + b[2]) / 2, by = (b[1] + b[3]) / 2;
      cam = { cx: bx - (bx - cam.cx) * f, cy: by - (by - cam.cy) * f, lz: cam.lz + Math.log(f) };
    }
    // the block lights up once the whole chip is in view, and stays lit while the camera dives in
    // a block lights up as the camera settles on the whole chip (from flight.lightAt of the way), and stays lit
    // while it dives in
    const lit = active && (flight ? flight.keep || (flight.lightAt != null && (now - flight.start) / flight.dur >= flight.lightAt) : true);
    focusT = lit ? Math.min(1, focusT + step / 1000 / focusDur) : flight && flight.to ? 0 : Math.max(0, focusT - step / 330);
    for (const w of waiters.splice(0)) {
      if (w.test()) w.resolve();
      else waiters.push(w);
    }

    gl.uniform2f(U("uRes"), W, H); gl.uniform2f(U("uCenter"), cam.cx, cam.cy); gl.uniform1f(U("uUmPx"), Math.exp(cam.lz));
    gl.uniform1f(U("uTime"), reduce ? 7 : t);
    gl.uniform1f(U("uOn"), reduce ? 0.7 : clamp01((t - onAt) / 1.5));
    // leaving mid-wafer: the wafer stays while the camera closes in on our die and fades once the die fills the
    // view (diving into one die of the wafer); flying home it comes back in the second half
    const fs = flight ? clamp01((now - flight.start) / flight.dur) : 0, ss = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
    const wafer = flight ? (flight.w0 ?? 0) * (1 - ss(.6, .95, fs)) + (flight.w1 ?? 0) * ss(.4, .9, fs)
      : active ? 0 : waferAmount(shown ?? story);
    gl.uniform1f(U("uWafer"), wafer);
    // the band sweeps in from the edge as the wafer appears, then drifts and follows the pointer. Flying in from the
    // wafer, the light (band and violet film) goes first, so it never washes over the dies up close.
    const light = flight ? wafer * (1 - ss(0, .35, fs)) : wafer;
    gl.uniform1f(U("uSheen"), -1.3 + 1.25 * light + .18 * Math.sin(t * .2) + (pointer.sx - .5) * .7);
    gl.uniform1f(U("uGlow"), light);
    // the package's pose: idle float, pointer tilt, drag (coasting, then back to rest)
    {
      const dts = Math.min(0.1, step / 1000);
      if (!spin.drag) {
        spin.yaw += spin.vy * dts; spin.pitch = Math.max(-0.45, Math.min(0.7, spin.pitch + spin.vp * dts));
        spin.vy *= Math.exp(-dts * 2.6); spin.vp *= Math.exp(-dts * 2.6);
        if (performance.now() - spin.free > 1400) { const k = 1 - Math.exp(-dts * 1.1); spin.yaw -= spin.yaw * k; spin.pitch -= spin.pitch * k; }
      }
    }
    gl.uniform1f(U("uTD"), td);
    if (td > 0) {
      const pose = reduce ? { yaw: 0, pitch: 0, bob: 0 } : {
        yaw: spin.yaw - (pointer.sx - 0.5) * 0.3 + 0.16 * Math.sin(t * 0.11),   // the face turns toward the pointer
        pitch: spin.pitch + (pointer.sy - 0.5) * 0.16 + 0.04 * Math.sin(t * 0.23),
        bob: 70 * Math.sin(t * 0.5),
      };
      const oc = orbitCam(td, cam, W, H, pose);
      gl.uniform3f(U("uCamPos"), ...oc.pos); gl.uniform3f(U("uCamR"), ...oc.right); gl.uniform3f(U("uCamU"), ...oc.up); gl.uniform3f(U("uCamF"), ...oc.fwd);
      gl.uniform1f(U("uFocal"), oc.focal); gl.uniform2f(U("uShift"), ...oc.shift); gl.uniform1f(U("uPkg"), oc.pkg); gl.uniform1f(U("uE"), oc.e);
    }
    gl.uniform1f(U("uActive"), active ? active.id : 0);
    gl.uniform2f(U("uSplit"), ...(active?.split ?? [0, 0]));
    gl.uniform4f(U("uRing"), ...(active?.ring ?? [0, 0, 0, 0]));
    gl.uniform1f(U("uSpecial"), active ? active.special || 0 : 0);
    gl.uniform1f(U("uActiveT"), lit ? focusT : 0);
    gl.uniform1f(U("uHover"), hover);
    gl.uniform3f(U("uPaper"), ...palette.paper); gl.uniform3f(U("uInk"), ...palette.ink);
    gl.uniform3f(U("uLive"), ...palette.live); gl.uniform3f(U("uMetal"), ...palette.metal);
    if (active) gl.uniform2f(U("uActiveC"), ...active.center);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Notify the UI only after textures are uploaded and a real frame has been drawn.
    if (texturesReady && onReady) { onReady(); onReady = null; }
    rafId = requestAnimationFrame(frame);
  }
  function kick() { if (!rafId && wanted()) rafId = requestAnimationFrame(frame); }

  const waiters = [];
  const until = (test) => new Promise((resolve) => { waiters.push({ test, resolve }); kick(); });

  // ---- textures: die first, the core when the browser is idle ----
  const [dieBase, dieFlow] = await Promise.all([bitmap("die-base.webp"), bitmap("die-flow.webp")]);
  texture(0, dieBase); texture(1, dieFlow); dieBase.close(); dieFlow.close();
  texturesReady = true;
  onAt = (performance.now() - t0) / 1000 + 0.6;
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 200));
  idle(async () => {
    const [cb, cf, cm] = await Promise.all([bitmap("core-base.webp"), bitmap("core-flow.webp"), bitmap("core-meta.webp")]);
    if (destroyed) return;
    texture(2, cb); texture(3, cf); texture(4, cm, true, true); cb.close(); cf.close(); cm.close();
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
    setStory(s) { story = s; if (shown === null) shown = s; kick(); },
    setHover(id) { hover = id || 0; },
    /** keep drawing during a transition even when not on the landing page */
    hold(on) { held = Math.max(0, held + (on ? 1 : -1)); kick(); },
    /** Fly to a block: pull back until the whole chip fits the screen, light the block up there, then dive
     *  into it. Resolves once the camera is on the block with its border drawn. */
    async flyTo(block) {   // page -> page vs from the landing: decided by mode and the block we are on
      api.hold(true);
      try {
        if (!cam) await until(() => !!cam);
        const prev = active;
        active = block; focusT = 0; diveTarget = 0; dive = 0;
        const home = mode === "home", w0 = home ? waferAmount(shown ?? story) : 0;
        const W = canvas.width, H = canvas.height;
        parked = null;
        let path, dur, lightAt;
        if (!home && prev) {
          // page -> page: no zoom at all. One fixed scale that shows the whole core (every page's block), the
          // camera slides sideways from the block we are on to the next; the new block lights up on the way.
          const lz = Math.log(Math.max(720 / (W * 0.9), 720 / (H * 0.86)));
          const c = (bb) => [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
          const [ax, ay] = c(prev.box ?? prev.bbox), [bx, by] = c(block.box ?? block.bbox);
          path = (p) => ({ cx: lerp(ax, bx, p), cy: lerp(ay, by, p), lz });
          parked = path(1);
          dur = 560 + Math.min(240, Math.hypot(bx - ax, by - ay) * 0.4); lightAt = 0.3; focusDur = 0.32; td = 0;
        } else {
          // from the landing: one continuous move, lifting until the whole chip is in view, down onto the block
          // (centred); it lights up from the top of the arc and its border is drawn on the way down
          const top = (home ? overviewCam(W, H) : fitCam(W, H, 0)).lz;
          path = arcPath({ ...cam }, pageCam(block.box ?? block.bbox, W, H), top);
          dur = td > 0 || w0 > 0 ? 2100 : 1800; lightAt = w0 > 0 ? 0.62 : 0.48; focusDur = 0.6;
        }
        // the only pause is at the end, on the lit block (chip-stage holds it before the page opens)
        await new Promise((done) => {
          flight = { path, to: block, td0: td, w0, lightAt, start: performance.now(), done, dur: reduce ? 1 : dur };
          kick();
        });
        await until(() => focusT >= 1);
      } finally { api.hold(false); }
    },
    /** Back to the landing view (nothing to do when no block is selected, so a second call is harmless). */
    async flyHome() {
      if (!active) return;
      api.hold(true);
      try {
        active = null; diveTarget = 0; parked = null;
        if (!cam) return;
        const homeTd = 1 - clamp01(story);
        await new Promise((done) => { flight = { from: { ...cam }, to: null, td0: 0, td1: homeTd, w1: waferAmount(story), start: performance.now(), dur: reduce ? 1 : 1400, done }; kick(); });
      } finally { api.hold(false); }
    },
    /** Arrive at a block without flying (a page was opened directly). */
    // on a page the chip is always flat (no 3D left over from an intro frame drawn before the page took over)
    placeAt(block) { active = block; focusT = 1; dive = diveTarget = 1; td = 0; parked = null; },
    setDive(on) { diveTarget = on ? 1 : 0; kick(); },
    /** The block's box in CSS pixels under the current camera. */
    rect(block) {
      if (!cam) return null;
      return screenRect(block.box ?? block.bbox, cam, canvas.width, canvas.height, canvas.width / innerWidth);
    },
    destroy() {
      destroyed = true;
      paletteWatch.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      removeEventListener("resize", onResize); removeEventListener("pointermove", onPointer);
      removeEventListener("pointerdown", onDown); removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onUp);
      document.removeEventListener("visibilitychange", onVisible);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
  kick();
  return api;
}
