// The SSC wordmark from the club uniform: one-weight strokes bent like routing, round ends, a via ring at the
// first S's tail and at the end of the C's top stroke. Drawn in currentColor.
const S = (x0: number, tail: number) =>
  `M${x0 + 88} 8 H${x0 + 21} A21 21 0 0 0 ${x0} 29 A21 21 0 0 0 ${x0 + 21} 50 H${x0 + 67} ` +
  `A21 21 0 0 1 ${x0 + 88} 71 A21 21 0 0 1 ${x0 + 67} 92 H${tail}`;

const STROKES = [S(48, 19), S(150, 152), "M353 8 H280 A26 26 0 0 0 254 34 V66 A26 26 0 0 0 280 92 H342"];

export function SscWordmark({ className, label = "SSC" }: { className?: string; label?: string }) {
  return <svg className={className} viewBox="-4 -4 384 108" role="img" aria-label={label}>
    <g fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
      {/* the strokes stop inside the via rings, so the rings stay open */}
      {STROKES.map((d) => <path key={d} d={d} />)}
      <circle cx="8" cy="92" r="7" strokeWidth="5" />
      <circle cx="364" cy="8" r="7" strokeWidth="5" />
    </g>
  </svg>;
}

/** The same letters as a routed trace: two edges with a signal line between them. Decoration for the footer. */
export function SscTrace() {
  return <svg className="ssc-trace" viewBox="-4 -4 384 108" aria-hidden="true">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {STROKES.map((d) => <path key={d} className="ssc-trace__edge" d={d} />)}
      {STROKES.map((d) => <path key={d} className="ssc-trace__core" d={d} />)}
      {STROKES.map((d) => <path key={d} className="traced ssc-trace__signal" d={d} pathLength={1} />)}
      <circle className="ssc-trace__via" cx="8" cy="92" r="7" /><circle className="ssc-trace__via" cx="364" cy="8" r="7" />
    </g>
  </svg>;
}
