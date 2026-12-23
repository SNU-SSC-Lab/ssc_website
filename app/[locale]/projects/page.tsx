import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectsPage } from "@/components/projects-page";
import { overview } from "@/data/projects";
import { landing } from "@/lib/landing-data";
import { isLocale, locales } from "@/lib/site-data";

type RouteProps = { params: Promise<{ locale: string }> };

export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: landing[locale].nav.projects, description: overview.summary[locale] };
}

export default async function Page({ params }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ProjectsPage locale={locale} />;
}
