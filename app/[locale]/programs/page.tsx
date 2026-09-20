import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgramsPage } from "@/components/section-pages";
import { isLocale } from "@/lib/site-data";
import { landing } from "@/lib/landing-data";

type RouteProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: landing[locale].nav.programs };
}

export default async function Page({ params }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ProgramsPage locale={locale} />;
}
