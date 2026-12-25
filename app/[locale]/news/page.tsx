import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewsPage } from "@/components/section-pages";
import { isLocale } from "@/lib/site-data";
import { sectionMetadata } from "@/lib/seo";

type RouteProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return sectionMetadata(locale, "news");
}

export default async function Page({ params }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <NewsPage locale={locale} />;
}
