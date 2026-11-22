import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GalleryAlbumPage } from "@/components/gallery-album-page";
import { galleryCover, galleryEvents, getGalleryEvent } from "@/lib/gallery-data";
import { localized } from "@/lib/gallery.mjs";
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
  return {
    title,
    description: (localized(event.description, locale) as string | null) ?? title,
    alternates: {
      canonical: `/${locale}/gallery/${event.slug}`,
      languages: { ko: `/ko/gallery/${event.slug}`, en: `/en/gallery/${event.slug}` },
    },
    openGraph: { images: [{ url: cover.src, width: cover.width, height: cover.height }] },
  };
}

export default async function GalleryAlbumRoute({ params }: AlbumRouteProps) {
  const { locale, event } = await resolveEvent(params);
  return <GalleryAlbumPage locale={locale} event={event} />;
}
