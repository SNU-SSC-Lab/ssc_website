// The yellow room (lithography light, blue filtered out). One switch for the whole landing:
//   - the page (type, paper, header) goes through an SVG colour matrix (#ssc-yellow-room, rendered by the stage),
//   - the chip render multiplies itself in the shader (uYr), so it can add the wafer's violet thin-film glow *after*
//     the filter — under a CSS multiply the violet would turn to mud.
// `yr` is 0..1. Called by the stage (desktop) or the phone backdrop as the scroll reaches the wafer.

export const YELLOW = [0.98, 0.94, 0.49];   // the filter: what survives of white light (sRGB multiply)

let last = -1;
export function setYellowRoom(yr) {
  if (typeof document === "undefined") return;
  const v = Math.round(Math.min(1, Math.max(0, yr)) * 100) / 100;
  if (v === last) return;
  last = v;
  const html = document.documentElement;
  html.style.setProperty("--yr", String(v));
  if (v > 0) html.dataset.yr = ""; else delete html.dataset.yr;
  const m = document.getElementById("ssc-yellow-room-matrix");
  if (m) {
    const [r, g, b] = YELLOW.map((c) => 1 - (1 - c) * v);
    m.setAttribute("values", `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`);
  }
}
