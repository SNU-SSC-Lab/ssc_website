// Isometric line drawings (DESIGN_SYSTEM.md §7, "선 도해"). Every line is computed from boxes on a grid, so they share one
// projection, one line weight and one accent: a single part of each figure is drawn in --signal.

type Tone = "line" | "signal";
const OX = 160, OY = 78;
const p = (x: number, y: number, z = 0) => `${(OX + (x - y) * 0.866).toFixed(1)} ${(OY + (x + y) * 0.5 - z).toFixed(1)}`;
const poly = (...points: string[]) => `M${points.join("L")}Z`;

function Line({ d, tone = "line", open = false }: { d: string; tone?: Tone; open?: boolean }) {
  return <path className={`traced line-fig__${tone}${open ? " is-open" : ""}`} d={d} pathLength={1} />;
}
/** A box standing at (x, y, z). Its faces are filled with the page colour, so later boxes hide what is behind them. */
function Box({ at: [x, y, z], size: [w, d, h], tone }: { at: [number, number, number]; size: [number, number, number]; tone?: Tone }) {
  const t = z + h, X = x + w, Y = y + d;
  return <>
    {h > 0 && <Line tone={tone} d={poly(p(x, Y, t), p(X, Y, t), p(X, Y, z), p(x, Y, z))} />}
    {h > 0 && <Line tone={tone} d={poly(p(X, y, t), p(X, Y, t), p(X, Y, z), p(X, y, z))} />}
    <Line tone={tone} d={poly(p(x, y, t), p(X, y, t), p(X, Y, t), p(x, Y, t))} />
  </>;
}
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Study: the layers of a chip, pulled apart. */
function Layers() {
  const S = 124, gap = 25;
  return <>
    {seq(5).map((i) => <g key={i}>
      <Box at={[0, 0, i * gap - 34]} size={[S, S, i === 0 ? 12 : 5]} tone={i === 3 ? "signal" : "line"} />
      {i < 4 && [[S, 0], [0, S], [S, S]].map(([x, y]) => <path key={`${x}${y}`} className="line-fig__guide" d={`M${p(x, y, i * gap - 34 + (i === 0 ? 12 : 5))}L${p(x, y, (i + 1) * gap - 34)}`} />)}
    </g>)}
    {seq(5).map((i) => <Line key={i} open d={`M${p(16 + i * 23, 14, 71)}L${p(16 + i * 23, i % 2 ? 72 : 110, 71)}L${p(Math.min(110, 27 + i * 23), i % 2 ? 72 : 110, 71)}`} />)}
  </>;
}

/** Chip design: a floorplan of blocks on a die, pads around the edge. */
function Die() {
  const S = 168;
  const blocks: [number, number, number, number, number][] = [[26, 26, 50, 44, 16], [84, 26, 58, 22, 9], [84, 56, 58, 34, 30], [26, 78, 34, 64, 11], [68, 98, 34, 44, 20], [110, 98, 32, 44, 8]];
  return <g transform="translate(0 -14)">
    <Box at={[0, 0, -10]} size={[S, S, 10]} />
    {seq(8).flatMap((i) => { const a = 18 + i * 17.4; return [[a, 5], [5, a], [a, S - 12], [S - 12, a]].map(([x, y]) => <Line key={`${i}-${x}-${y}`} d={poly(p(x, y), p(x + 7, y), p(x + 7, y + 7), p(x, y + 7))} />); })}
    {blocks.map(([x, y, w, d, h], i) => <Box key={i} at={[x, y, 0]} size={[w, d, h]} tone={i === 2 ? "signal" : "line"} />)}
  </g>;
}

/** Process and device: a transistor, source and drain in the substrate and the gate across them. */
function Transistor() {
  return <g transform="translate(0 4)">
    <Box at={[0, 0, -40]} size={[176, 116, 40]} />
    <Line open d={`M${p(12, 116, 0)}L${p(12, 116, -20)}L${p(62, 116, -20)}L${p(62, 116, 0)}`} />
    <Line open d={`M${p(114, 116, 0)}L${p(114, 116, -20)}L${p(164, 116, -20)}L${p(164, 116, 0)}`} />
    <Line d={poly(p(12, 0), p(62, 0), p(62, 116), p(12, 116))} />
    <Line d={poly(p(114, 0), p(164, 0), p(164, 116), p(114, 116))} />
    {seq(2).map((i) => <Box key={i} at={[28, 18 + i * 56, 0]} size={[18, 24, 26]} />)}
    <Box at={[60, 0, 0]} size={[56, 116, 5]} />
    <Box at={[60, 0, 5]} size={[56, 116, 34]} tone="signal" />
    {seq(2).map((i) => <Box key={i} at={[130, 18 + i * 56, 0]} size={[18, 24, 26]} />)}
  </g>;
}

/** Industry: a wafer and its dies, one of them picked out. */
function Wafer() {
  const R = 100, step = 25, cy = 128, rx = R * 1.2247, ry = R * 0.7071;
  const at = (x: number, y: number) => `${(160 + (x - y) * 0.866).toFixed(1)} ${(cy + (x + y) * 0.5).toFixed(1)}`;
  const cuts = seq(7).map((i) => (i - 3) * step);
  const half = (c: number) => Math.sqrt((R - 7) ** 2 - c * c);
  return <>
    <Line d={`M${160 - rx} ${cy}v9A${rx} ${ry} 0 0 0 ${160 + rx} ${cy + 9}v-9`} open />
    <Line d={`M${160 - rx} ${cy}A${rx} ${ry} 0 1 1 ${160 + rx} ${cy}A${rx} ${ry} 0 1 1 ${160 - rx} ${cy}Z`} />
    {cuts.map((c) => <g key={c}>
      <Line open d={`M${at(c, -half(c))}L${at(c, half(c))}`} />
      <Line open d={`M${at(-half(c), c)}L${at(half(c), c)}`} />
    </g>)}
    <Line tone="signal" d={poly(at(25, -25), at(50, -25), at(50, 0), at(25, 0))} />
  </>;
}

/** Connect: chips on one board, wired together. */
function Board() {
  const chips: [number, number, number][] = [[18, 18, 44], [118, 26, 40], [30, 118, 36], [108, 104, 54]];
  const wires = [[[62, 34], [90, 34], [90, 46], [118, 46]], [[40, 62], [40, 90], [48, 90], [48, 118]], [[138, 66], [138, 104]], [[66, 136], [108, 136]]];
  return <g transform="translate(0 -12)">
    <Box at={[0, 0, -8]} size={[180, 180, 8]} />
    {wires.flatMap((wire, i) => [-5, 0, 5].map((o) => {
      const across = wire[0][1] === wire[1][1];
      return <Line key={`${i}${o}`} open tone={i === 3 && o === 0 ? "signal" : "line"} d={`M${wire.map(([x, y]) => p(across ? x + (wire.length > 2 && x === 90 ? -o : 0) : x + o, across ? y + o : y + (wire.length > 2 && y === 90 ? -o : 0))).join("L")}`} />;
    }))}
    {chips.map(([x, y, s], i) => <g key={i}>
      <Box at={[x, y, 0]} size={[s, s, 14]} />
      <Line d={poly(p(x + 9, y + 9, 14), p(x + s - 9, y + 9, 14), p(x + s - 9, y + s - 9, 14), p(x + 9, y + s - 9, 14))} />
    </g>)}
  </g>;
}

const figures = { layers: Layers, die: Die, transistor: Transistor, wafer: Wafer, board: Board };
export type LineFigureName = keyof typeof figures;

/** The drawing for each program that has no photo of its own yet. */
export const programFigure: Record<string, LineFigureName> = { study: "layers", "chip-design": "die", "process-device": "transistor", "industry-visit": "wafer" };

/** Decorative: the text beside it always says the same thing. Wrap it in <Draw> to have it drawn on entry. */
export function LineFigure({ name }: { name: LineFigureName }) {
  const Figure = figures[name];
  return <svg className="line-fig" viewBox="0 0 320 256" aria-hidden="true"><Figure /></svg>;
}
