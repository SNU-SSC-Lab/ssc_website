import Link from "next/link";
import { RecruitmentCta } from "@/components/recruitment-cta";
import { RelatedPrograms } from "@/components/related-programs";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { projectList } from "@/data/projects";
import type { ProgramDetail } from "@/lib/program-data";
import type { Locale } from "@/lib/site-data";

// The chip-design program (2.2): what it is, then its projects as rows, newest first. Each row opens the project's
// own page (/programs/chip-design/<slug>). A new semester is one more entry in projectList (data/projects.ts).
export function ProjectListPage({ locale, program }: { locale: Locale; program: ProgramDetail }) {
  const ko = locale === "ko";
  const n = `2.${Number(program.index)}`;
  const spec: [string, string][] = [["PROGRAM", n], ["CATEGORY", program.category], ["TRACK", program.tag], ["PROJECTS", String(projectList.length).padStart(2, "0")]];

  return <>
    <SiteHeader locale={locale} path={`/programs/${program.slug}`} />
    <main className="ds-page program-v3">
      <section className="ds-head" aria-labelledby="detail-title"><div className="container">
        <p className="eyebrow"><Link className="ds-back" href={`/${locale}/programs`}>2 / PROGRAMS</Link> / {program.category.toUpperCase()} · {program.tag.toUpperCase()}</p>
        <div className="ds-head__grid">
          <div><h1 id="detail-title">{program.title}</h1><p className="ds-head__lead">{program.overview}</p></div>
          <dl className="ds-spec">{spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div></section>

      <section className="ds-section" aria-labelledby="project-list-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{n} / PROJECTS</p><h2 id="project-list-title">{ko ? "프로젝트 목록" : "Projects"}</h2></header>
        <ol className="prog-list">
          {projectList.map((project) => <li key={project.slug}>
            <Link className="prog-row is-static" href={`/${locale}/programs/${program.slug}/${project.slug}`}>
              <span className="prog-row__n">{n}.{project.number}</span>
              <span className="prog-row__body"><small>{project.name} · {project.term}</small><b>{project.title[locale]}</b><span>{project.summary[locale]}</span></span>
              <i aria-hidden="true">→</i>
            </Link>
          </li>)}
        </ol>
      </div></section>
      <RelatedPrograms locale={locale} currentSlug={program.slug} index={projectList.length + 1} chapter={n} />
      <RecruitmentCta locale={locale} />
    </main>
    <SiteFooter locale={locale} />
  </>;
}
