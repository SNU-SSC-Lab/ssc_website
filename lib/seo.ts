import type { Metadata } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { landing } from "./landing-data";
import type { Locale } from "./site-data";

export const siteUrl = "https://www.snussc.com";
export const siteName = "SNU SemiCon";
export const publicSections = ["about", "programs", "schedule", "gallery", "news", "members", "contact"] as const;

export const homeMetadata = {
  ko: {
    title: "SNU SemiCon | 서울대학교 반도체 동아리",
    description: "서울대학교 반도체 동아리 SNU SemiCon(SSC). 반도체 설계, AI 반도체, 회로 설계, 연구 프로젝트 및 산학 활동을 진행하는 서울대학교 학생 커뮤니티입니다.",
  },
  en: {
    title: "SNU SemiCon | Seoul National University Semiconductor Club",
    description: "SNU SemiCon (SSC) is Seoul National University's semiconductor club, exploring semiconductor design, AI hardware, circuit design, research projects, and industry collaboration.",
  },
} satisfies Record<Locale, { title: string; description: string }>;

const openGraphLocales = { ko: "ko_KR", en: "en_US" } as const;

// Add a 1200 × 630 PNG here and rebuild to enable sharing images.
// Never publish an image URL that would return 404.
const hasSocialImage = existsSync(join(process.cwd(), "public", "og-image.png"));

export function languageAlternates(path = "") {
  return {
    ko: `${siteUrl}/ko${path}`,
    en: `${siteUrl}/en${path}`,
    ...(path === "" ? { "x-default": siteUrl } : {}),
  };
}

function socialMetadata(locale: Locale, url: string, title: string, description: string): Metadata {
  const images = hasSocialImage
    ? [{ url: `${siteUrl}/og-image.png`, width: 1200, height: 630, alt: "SNU SemiCon (SSC) — Seoul National University Semiconductor Club" }]
    : undefined;

  return {
    openGraph: {
      type: "website", title, description, url, siteName,
      locale: openGraphLocales[locale],
      alternateLocale: [openGraphLocales[locale === "ko" ? "en" : "ko"]],
      ...(images ? { images } : {}),
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title, description,
      ...(images ? { images } : {}),
    },
  };
}

export function localizedMetadata(locale: Locale, path: string, title: string, description: string): Metadata {
  const fullTitle = path === "" ? title : `${title} | ${siteName}`;
  const url = `${siteUrl}/${locale}${path}`;
  return {
    title: path === "" ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    ...socialMetadata(locale, url, fullTitle, description),
  };
}

export function sectionMetadata(locale: Locale, section: (typeof publicSections)[number]): Metadata {
  const copy = landing[locale];
  const sections = {
    about: {
      title: locale === "ko" ? "SSC 소개" : "About SSC",
      description: locale === "ko"
        ? "함께 배우고 만들며 연결하는 서울대학교 반도체 커뮤니티 SSC를 소개합니다."
        : "Meet SSC, a Seoul National University semiconductor community that learns, builds, and connects together.",
    },
    programs: { title: copy.nav.programs, description: copy.programSection.description },
    schedule: {
      title: copy.nav.schedule,
      description: locale === "ko"
        ? "서울대학교 반도체 동아리 SSC의 세미나, 성과공유, 행사, 대회 일정을 한눈에 확인하세요."
        : "See SSC's seminars, progress reviews, events, and competitions for the semester at a glance.",
    },
    gallery: { title: copy.nav.gallery, description: copy.gallerySection.description },
    news: { title: copy.nav.news, description: copy.newsSection.description },
    members: {
      // The members page is English-only (hero included), so both titles lead with "Members".
      title: locale === "ko" ? "Members · SSC 구성원" : "Members",
      description: locale === "ko"
        ? "서울대학교 반도체 동아리 SNU SemiCon(SSC)의 운영진, 고문, 창립 멤버와 구성원을 소개합니다."
        : "Meet the leadership, advisors, founders, and members of SNU SemiCon (SSC), Seoul National University's semiconductor club.",
    },
    contact: { title: copy.nav.contact, description: copy.contact.description },
  };
  const { title, description } = sections[section];
  return localizedMetadata(locale, `/${section}`, title, description);
}

export function albumMetadata(
  locale: Locale,
  slug: string,
  title: string,
  description: string,
  cover: { src: string; width: number; height: number; alt: string },
): Metadata {
  const metadata = localizedMetadata(locale, `/gallery/${slug}`, title, description);
  const images = [{ url: `${siteUrl}${cover.src}`, width: cover.width, height: cover.height, alt: cover.alt }];
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, images },
    twitter: { ...metadata.twitter, card: "summary_large_image", images },
  };
}

const gateTitle = "SNU SemiCon | 한국어 · English";
const gateDescription = "서울대학교 반도체 동아리 SNU SemiCon(SSC). 한국어 또는 English를 선택하세요. Choose your language to explore Seoul National University's semiconductor club.";

export const languageGateMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: gateTitle,
  description: gateDescription,
  alternates: { canonical: siteUrl, languages: languageAlternates() },
  robots: { index: true, follow: true },
  ...socialMetadata("ko", siteUrl, gateTitle, gateDescription),
};

// Google takes the site name shown above a search result from this WebSite entry.
// The domain comes last in alternateName as Google's suggested fallback.
const websiteJsonLd = {
  "@type": "WebSite",
  "@id": `${siteUrl}/#website`,
  name: siteName,
  alternateName: ["SSC", "SNU SSC", "snussc.com"],
  url: `${siteUrl}/`,
  publisher: { "@id": `${siteUrl}/#organization` },
};

const organizationJsonLd = {
  "@type": "Organization",
  "@id": `${siteUrl}/#organization`,
  name: siteName,
  alternateName: ["SSC", "서울대학교 반도체 동아리"],
  url: siteUrl,
  logo: `${siteUrl}/images/brand/logo-letter-alpha.png`,
  // This account is linked in the existing site footer and contact page.
  sameAs: ["https://www.instagram.com/snu.ssc/"],
};

export const siteJsonLd = { "@context": "https://schema.org", "@graph": [websiteJsonLd, organizationJsonLd] };
