import Image from "next/image";
import Link from "next/link";
import { categoryLabel, eventDate, generationLabel, localized } from "@/lib/gallery.mjs";
import { galleryCover, galleryEvents } from "@/lib/gallery-data";
import type { Locale } from "@/lib/site-data";

const copy = {
  ko: { photos: (n: number) => `사진 ${n}장`, open: "앨범 보기:" },
  en: { photos: (n: number) => `${n} photo${n === 1 ? "" : "s"}`, open: "Open album:" },
} as const;

/** Published events (data/gallery.json), newest first; each card opens the event's album page. */
export function GalleryEventGrid({ locale }: { locale: Locale }) {
  const text = copy[locale];
  return <div className="container gallery-events">
    {galleryEvents.map((event, index) => {
      const cover = galleryCover(event);
      const title = localized(event.title, locale) as string;
      const meta = [categoryLabel(event.category, locale), generationLabel(event.generation, locale)].filter(Boolean).join(" · ");
      return <Link
        key={event.id}
        href={`/${locale}/gallery/${event.slug}`}
        className={`mosaic__item gallery-events__item${index === 0 ? " gallery-events__item--lead" : ""}`}
        aria-label={`${text.open} ${title}`}
      >
        {/* a figure on the sheet, like the fallback mosaic: the photo, and its caption under it (not over it).
            Already resized WebP from the automation; serving it as is keeps the Hobby image quota untouched. */}
        <span className="mosaic__photo">
          <Image src={cover.thumb} alt={localized(cover.alt, locale) as string} fill unoptimized
            sizes="(max-width: 700px) 100vw, 50vw" />
        </span>
        <span className="mosaic__cap">
          <small>{meta}</small>
          <strong>{title}</strong>
          <i aria-hidden="true">↗</i>
          <em>{eventDate(event)} · {text.photos(event.photos.length)}</em>
        </span>
      </Link>;
    })}
  </div>;
}
