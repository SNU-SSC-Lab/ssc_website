# Chip stage

The landing page sits over team 05's chip (`v_ternary8`, MyChip), drawn in WebGL2 with current running
along its wires. Every page of the site is a place on that chip, and moving between pages is a flight over it.

## Where things are

| What | File |
| --- | --- |
| Renderer (shader, camera, flights, texture loading) | `lib/chip/engine.mjs` |
| Camera maths (pure, tested) | `lib/chip/camera.mjs`, `tests/chip-camera.test.mjs` |
| Page ↔ chip mapping, nav groups | `lib/chip/targets.mjs` |
| Stage in the locale layout, transitions, still fallback | `components/chip/chip-stage.tsx` |
| Map + location under the header | `components/chip/page-bar.tsx` |
| Landing hero and story copy | `components/home-page.tsx`, `lib/chip/story-copy.ts`, `components/chip/home-motion.tsx` |
| Styles | `app/chip.css` |
| Textures | `public/chip/*.webp`, `public/chip/chip.json` |

## Page ↔ chip

| Group (category) | Page → block |
| --- | --- |
| SSC · CORE LOGIC | about → `u_controller`, members → `u_weights`, contact → `u_rx` |
| 활동 · DATAPATH · CLOCK | programs → `u_acc`, schedule → clock tree, news → `u_tx`, gallery → whole die |
| 인프라 · POWER · IO | server → pad ring |

## Transitions

- **landing → page**: fly to the block (1.4 s) → its border is drawn → selection brackets → the selection grows
  into the page (0.82 s; the route changes at 75 %) → the curtain lifts and the content enters from the side
  of the chip the block sits on.
- **page → page**: the page thins out (0.46 s) → a quicker flight (1.15 s, sine ease) → the same opening (0.72 s).
- **page → landing** (logo or the small map): the page folds back onto its block → fly out.
- Back/forward and typed URLs skip the animation; the stage just takes the right state.

## Load rules

- Frames are drawn only while the landing page is showing or a transition runs. Behind a page: none
  (measured: 0 rAF/s on a content page, one loop at 60/s on the landing).
- Hidden tab: nothing is drawn.
- Device-pixel ratio starts at ≤ 1.25 and steps down to 0.75 when frames run slow.
- The engine starts after first paint (idle callback). The die textures (~0.9 MB) load first; the core detail
  (~1 MB) loads when the browser is idle, decoded off the main thread (`createImageBitmap`).
- Phones / coarse pointers, screens under 900 px, no WebGL2, or Data Saver: a still image
  (`die-still.webp`, 156 KB) and plain navigation.
- `prefers-reduced-motion`: no intro, no flights' motion beyond a cut, still pulses.

## The textures are an abstracted render

`public/chip/` is made by `hero-spike/render_abstract.py` from the team's GDS/DEF, without foundry geometry:

- standard cells and IO cells are generic boxes at their placed position and size; the IO ring, pads and
  cell interiors are generated look-alike patterns, not the PDK's shapes;
- routing is re-drawn from the DEF as centre lines of one stylised width per layer (no real widths/spacing);
- what remains is the team's own placement and routing, and the pad and ring positions a die photo shows.

Before this is pushed to a public repository or deployed: team 05's consent, and the MyChip/ETRI terms.

## The first scene: the packaged chip in 3D (2026-11-29)

The landing opens on team 05's die in an open-cavity ceramic package (dark alumina body, stepped cavity,
gold die-attach floor, bond fingers, seal ring and castellations, 28 gold wires from the die pads). It is
ray-traced in the same fragment shader (`scene3d` in `lib/chip/engine.mjs`: boxes + capsules), so the die's
top face is the flat render itself. `orbitCam` (`lib/chip/camera.mjs`) blends the floating, angled view
(td = 1) into straight-down on the die (td = 0), which equals scene 1's 2D camera pixel for pixel; from
there the flat render takes over. td follows the scroll (scene 0 → 1); page flights first bring td to 0.
Drag (right half of the hero) turns the package; it coasts, then settles back. The pointer tilts it.
