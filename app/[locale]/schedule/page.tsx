import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SchedulePage } from "@/components/schedule-page";
import { isLocale } from "@/lib/site-data";
import { sectionMetadata } from "@/lib/seo";

type RouteProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const metadata = sectionMetadata(locale, "schedule");
  return { ...metadata, alternates: { ...metadata.alternates, types: { "text/calendar": "/schedule.ics" } } };
}

export default async function Page({ params }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <SchedulePage locale={locale} />;
}
