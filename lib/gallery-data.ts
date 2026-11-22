import galleryJson from "@/data/gallery.json";
import { coverOf, findEvent, sortEvents, validateGallery } from "@/lib/gallery.mjs";

type Text = { ko: string; en?: string };

export type GalleryPhoto = {
  id: string;
  src: string;
  thumb: string;
  width: number;
  height: number;
  caption: Text | null;
  alt: Text;
};

export type GalleryCategory = "workshop" | "research" | "kickoff" | "social" | "other";

export type GalleryEvent = {
  id: string;
  slug: string;
  title: Text;
  description: Text | null;
  start: string;
  end: string | null;
  category: GalleryCategory;
  generation: number | null;
  credit: string | null;
  cover: string | null;
  photos: GalleryPhoto[];
};

// Validated once at build time: a malformed file fails the build, so the last good deployment stays up.
const data = validateGallery(galleryJson) as { version: 1; events: GalleryEvent[] };

export const galleryEvents: GalleryEvent[] = sortEvents(data.events);

export function getGalleryEvent(slug: string): GalleryEvent | null {
  return findEvent(galleryEvents, slug);
}

export function galleryCover(event: GalleryEvent): GalleryPhoto {
  return coverOf(event);
}
