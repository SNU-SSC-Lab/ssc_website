// Gallery data (data/gallery.json, written by the SSC automation server, SSC-A17) -> event cards and albums.
// Contract v1: docs/design/GALLERY_AUTOMATION_DESIGN.md §7. Only organizer-approved (Public) events are in the
// file; photos are already resized WebP without metadata, so the page serves them as they are.

import { formatRange, localized, toDay } from "./schedule.mjs";

export { formatRange, localized };

export const GALLERY_CATEGORIES = ["workshop", "research", "kickoff", "social", "other"];

const ID = /^[a-z0-9_]{6,32}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Our own folder, or an https host later (docs: a move to object storage changes only these values).
const SRC = /^(\/gallery\/[A-Za-z0-9/_.-]+\.(webp|jpg|jpeg|png|avif)|https:\/\/\S+)$/;

function fail(message) {
  throw new Error(`gallery.json: ${message}`);
}

function checkPhoto(photo, eventId, photoIds) {
  if (!photo?.id || !ID.test(photo.id)) fail(`${eventId} has a photo without a valid id`);
  if (photoIds.has(photo.id)) fail(`${eventId} repeats photo ${photo.id}`);
  photoIds.add(photo.id);
  for (const key of ["src", "thumb"]) {
    if (typeof photo[key] !== "string" || !SRC.test(photo[key]) || photo[key].includes("..")) {
      fail(`${eventId}/${photo.id} has an invalid ${key}`);
    }
  }
  for (const key of ["width", "height"]) {
    if (!Number.isInteger(photo[key]) || photo[key] <= 0) fail(`${eventId}/${photo.id} needs a positive ${key}`);
  }
  if (!photo.alt?.ko) fail(`${eventId}/${photo.id} needs alt.ko`);
}

/** Throws on anything the pages cannot show; returns the data unchanged. */
export function validateGallery(data) {
  if (!data || data.version !== 1) fail("unsupported version");
  if (!Array.isArray(data.events)) fail("events must be a list");
  const ids = new Set();
  const slugs = new Set();
  for (const event of data.events) {
    if (!event?.id || !ID.test(event.id) || ids.has(event.id)) fail(`missing or repeated id ${event?.id}`);
    ids.add(event.id);
    if (!event.slug || !SLUG.test(event.slug) || slugs.has(event.slug)) fail(`${event.id} has a missing or repeated slug`);
    slugs.add(event.slug);
    if (!event.title?.ko) fail(`${event.id} needs title.ko`);
    const start = toDay(event.start);
    if (event.end != null && toDay(event.end) < start) fail(`${event.id} ends before it starts`);
    if (!GALLERY_CATEGORIES.includes(event.category)) fail(`${event.id} has unknown category ${event.category}`);
    if (event.generation != null && (!Number.isInteger(event.generation) || event.generation < 1)) {
      fail(`${event.id} has an invalid generation`);
    }
    if (!Array.isArray(event.photos) || event.photos.length === 0) fail(`${event.id} needs at least one photo`);
    const photoIds = new Set();
    for (const photo of event.photos) checkPhoto(photo, event.id, photoIds);
    if (event.cover != null && !photoIds.has(event.cover)) fail(`${event.id} cover is not one of its photos`);
  }
  return data;
}

/** Newest first; same start -> title order, so the page never reshuffles between builds. */
export function sortEvents(events) {
  return [...events].sort((a, b) => b.start.localeCompare(a.start) || a.title.ko.localeCompare(b.title.ko));
}

export function coverOf(event) {
  return event.photos.find((photo) => photo.id === event.cover) ?? event.photos[0];
}

export function findEvent(events, slug) {
  return events.find((event) => event.slug === slug) ?? null;
}

const CATEGORY_LABELS = {
  workshop: { ko: "워크숍", en: "WORKSHOP" },
  research: { ko: "연구 세션", en: "RESEARCH SESSION" },
  kickoff: { ko: "킥오프", en: "KICKOFF" },
  social: { ko: "교류", en: "SOCIAL" },
  other: { ko: "활동", en: "ACTIVITY" },
};

export function categoryLabel(category, locale) {
  return localized(CATEGORY_LABELS[category] ?? CATEGORY_LABELS.other, locale);
}

/** "2기" / "2nd Gen." */
export function generationLabel(generation, locale) {
  if (!generation) return null;
  if (locale === "ko") return `${generation}기`;
  const suffix = generation % 100 >= 11 && generation % 100 <= 13 ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" })[generation % 10] ?? "th";
  return `${generation}${suffix} Gen.`;
}

/** "2026. 11. 6. — 11. 7." style, with the year once. */
export function eventDate(event) {
  return `${event.start.slice(0, 4)}. ${formatRange(event)}`;
}
