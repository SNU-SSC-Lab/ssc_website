import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectsPage } from "@/components/projects-page";
import { projectList } from "@/data/projects";
import { isLocale, locales } from "@/lib/site-data";

type RouteProps = { params: Promise<{ locale: string; slug: string; project: string }> };

// Only the chip-design program has projects of its own so far.
const PROGRAM = "chip-design";

export function generateStaticParams() {
  return locales.flatMap((locale) => projectList.map((project) => ({ locale, slug: PROGRAM, project: project.slug })));
}

async function resolve(params: RouteProps["params"]) {
  const { locale, slug, project: projectSlug } = await params;
  const project = projectList.find((p) => p.slug === projectSlug);
  if (!isLocale(locale) || slug !== PROGRAM || !project) notFound();
  return { locale, project };
}

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale, project } = await resolve(params);
  const path = `/programs/${PROGRAM}/${project.slug}`;
  return {
    title: project.title[locale],
    description: project.summary[locale],
    alternates: { canonical: `/${locale}${path}`, languages: { ko: `/ko${path}`, en: `/en${path}` } },
  };
}

export default async function ProjectRoute({ params }: RouteProps) {
  const { locale, project } = await resolve(params);
  // one project so far, so one page; the next project adds its own component here
  return <ProjectsPage locale={locale} project={project} />;
}
