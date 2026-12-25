import type { ReactNode } from "react";
import { SectionRail } from "@/components/section-rail";

type PageHeadProps = {
  id: string;                                       // the h1's id; the section is labelled by it
  label: ReactNode;                                 // "2 / PROGRAMS", or a link back followed by the page's own name
  title: string;                                    // "\n" breaks the line
  lead?: ReactNode;
  spec?: readonly (readonly string[])[];            // [key, value] rows for the spec table
  children?: ReactNode;                             // right column, under the spec: contact pins, a subscribe button
};

/** The top of every Sheet page (DESIGN_SYSTEM.md §6): label, h1 and lead on the left, facts or actions on the right. */
export function PageHead({ id, label, title, lead, spec, children }: PageHeadProps) {
  return <><section className="ds-head" aria-labelledby={id}><div className="container">
    <p className="eyebrow">{label}</p>
    <div className="ds-head__grid">
      <div><h1 id={id}>{title}</h1>{lead && <p className="ds-head__lead">{lead}</p>}</div>
      {(spec || children) && <div className="ds-head__aside">
        {spec && <dl className="ds-spec">{spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        {children}
      </div>}
    </div>
  </div></section><SectionRail /></>;
}
