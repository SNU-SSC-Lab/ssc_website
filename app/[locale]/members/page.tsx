import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MembersPage } from "@/components/members-page";
import { isLocale, locales } from "@/lib/site-data";
import { sectionMetadata } from "@/lib/seo";

export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return sectionMetadata(locale, "members");
}

export default async function MembersRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <MembersPage locale={locale} />;
}
