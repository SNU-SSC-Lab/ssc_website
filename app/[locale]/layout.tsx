import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/site-data";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { homeMetadata, siteUrl } from "@/lib/seo";
import { OrganizationJsonLd } from "@/components/organization-json-ld";
import "../globals.css";
import "../design-system.css";
import "../chip.css";
import "../pages.css";
import { ChipStage } from "@/components/chip/chip-stage";
import { mono, slogan, tech, themeScript } from "@/lib/fonts";

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocaleLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const localized = homeMetadata[locale];

  return {
    metadataBase: new URL(siteUrl),
    title: { default: localized.title, template: "%s | SNU SemiCon" },
    description: localized.description,
    robots: { index: true, follow: true },
  };
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return <html lang={locale} className={`${mono.variable} ${slogan.variable} ${tech.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body><OrganizationJsonLd /><ChipStage>{children}</ChipStage></body></html>;
}
