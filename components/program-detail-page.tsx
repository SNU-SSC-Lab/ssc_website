import Image from "next/image";
import Link from "next/link";
import { RecruitmentCta } from "@/components/recruitment-cta";
import { RelatedPrograms } from "@/components/related-programs";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { ProgramDetail } from "@/lib/program-data";
import type { Locale } from "@/lib/site-data";

// One program as a sub-chapter of the datasheet (2.n): spec block, overview, how it works as rows, figures.
export function ProgramDetailPage({ locale, program }: { locale: Locale; program: ProgramDetail }) {
  const ko = locale === "ko";
  const n = `2.${Number(program.index)}`;
  const hasPhotos = !!program.images?.length;
  const t = ko
    ? { overview: "프로그램 소개", details: "진행 방식", gallery: "현장 기록", back: "프로그램 전체" }
    : { overview: "Program overview", details: "How it works", gallery: "Field notes", back: "All programs" };
  const spec: [string, string][] = [["PROGRAM", n], ["CATEGORY", program.category], ["TRACK", program.tag], ["SECTIONS", String(program.sections.length).padStart(2, "0")]];

  return <>
    <SiteHeader locale={locale} path={`/programs/${program.slug}`} />
    <main className="ds-page program-v3">
      <section className="ds-head" aria-labelledby="detail-title"><div className="container">
        <p className="eyebrow"><Link className="ds-back" href={`/${locale}/programs`}>2 / PROGRAMS</Link> / {program.category.toUpperCase()} · {program.tag.toUpperCase()}</p>
        <div className="ds-head__grid">
          <div><h1 id="detail-title">{program.title}</h1><p className="ds-head__lead">{program.summary}</p></div>
          <dl className="ds-spec">{spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div></section>

      <section className="ds-section" aria-labelledby="program-overview-title"><div className="container">
        <p className="eyebrow">{n}.1 / OVERVIEW</p>
        <h2 id="program-overview-title" className="sr-only">{t.overview}</h2>
        <p className="ds-big">{program.overview}</p>
      </div></section>

      <section className="ds-section" aria-labelledby="program-details-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{n}.2 / DETAILS</p><h2 id="program-details-title">{t.details}</h2></header>
        <ol className="ds-rows ds-rows--detail">{program.sections.map((section, i) => <li key={`${section.eyebrow}-${section.title}`}>
          <span className="ds-rows__n">{n}.2.{i + 1}<small>{section.eyebrow}</small></span>
          <h3>{section.title}</h3>
          <div>
            <p>{section.body}</p>
            {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
          </div>
        </li>)}</ol>
      </div></section>

      {hasPhotos && <section className="ds-section" aria-labelledby="program-gallery-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{n}.3 / FIELD NOTES</p><h2 id="program-gallery-title">{t.gallery}</h2></header>
        <div className="ds-figs">
          {program.images!.map((image, index) => <figure key={image.src}>
            <div className="ds-figs__photo"><Image src={image.src} alt={image.alt} fill sizes="(max-width: 800px) 100vw, 50vw" /></div>
            <figcaption><small>Fig. {n}.{index + 1}</small>{image.alt}</figcaption>
          </figure>)}
        </div>
      </div></section>}
      <RelatedPrograms locale={locale} currentSlug={program.slug} index={hasPhotos ? 4 : 3} chapter={n} />
      <RecruitmentCta locale={locale} />
    </main>
    <SiteFooter locale={locale} />
  </>;
}
