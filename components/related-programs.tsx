import Link from "next/link";
import { getPrograms, type ProgramSlug } from "@/lib/program-data";
import type { Locale } from "@/lib/site-data";

/** The other programs as rows. `index`: this section's number under the program's chapter (3 without a gallery,
 *  4 with one), so numbers never skip; `chapter` is the program's own number (2.n). */
export function RelatedPrograms({ locale, currentSlug, index = 4, chapter = "2" }: { locale: Locale; currentSlug: ProgramSlug; index?: number; chapter?: string }) {
  const programs = getPrograms(locale).filter(({ slug }) => slug !== currentSlug);

  return <section className="ds-section related-v3" aria-labelledby="related-programs-title">
    <div className="container">
      <header className="ds-section__head">
        <p className="eyebrow">{chapter}.{index} / EXPLORE MORE</p>
        <h2 id="related-programs-title">{locale === "ko" ? "다른 프로그램" : "Related programs"}</h2>
      </header>
      <ol className="prog-list">
        {programs.map((program) => <li key={program.slug}>
          <Link className="prog-row is-static" href={`/${locale}/programs/${program.slug}`}>
            <span className="prog-row__n">2.{Number(program.index)}</span>
            <span className="prog-row__body"><small>{program.category} · {program.tag}</small><b>{program.title}</b><span>{program.summary}</span></span>
            <i aria-hidden="true">→</i>
          </Link>
        </li>)}
      </ol>
    </div>
  </section>;
}
