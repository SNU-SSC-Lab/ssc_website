import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GalleryAlbumPage } from "@/components/gallery-album-page";
import { galleryCover, galleryEvents, getGalleryEvent } from "@/lib/gallery-data";
import { localized } from "@/lib/gallery.mjs";
import { albumMetadata } from "@/lib/seo";
import { isLocale, locales } from "@/lib/site-data";

type AlbumRouteProps = { params: Promise<{ locale: string; slug: string }> };

// Only events in data/gallery.json exist; anything else (e.g. an unpublished event) is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((locale) => galleryEvents.map(({ slug }) => ({ locale, slug })));
}

async function resolveEvent(params: AlbumRouteProps["params"]) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const event = getGalleryEvent(slug);
  if (!event) notFound();
  return { locale, event };
}

export async function generateMetadata({ params }: AlbumRouteProps): Promise<Metadata> {
  const { locale, event } = await resolveEvent(params);
  const title = localized(event.title, locale) as string;
  const cover = galleryCover(event);
  // Albums often have only Korean copy; give the English page its own description instead of repeating it.
  const ownDescription = event.description?.[locale];
  const description = ownDescription ?? (locale === "ko"
    ? `${title} — 서울대학교 반도체 동아리 SSC 활동 사진`
    : `Photos from ${title}, an activity of SNU SemiCon (SSC).`);
  return albumMetadata(locale, event.slug, title, description, {
    src: cover.src, width: cover.width, height: cover.height, alt: localized(cover.alt, locale) as string,
  });
}

export default async function GalleryAlbumRoute({ params }: AlbumRouteProps) {
  const { locale, event } = await resolveEvent(params);
  return <GalleryAlbumPage locale={locale} event={event} />;
}
