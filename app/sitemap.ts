import type { MetadataRoute } from "next";
import { projectList } from "@/data/projects";
import { galleryEvents } from "@/lib/gallery-data";
import { getPrograms } from "@/lib/program-data";
import { languageAlternates, publicSections, siteUrl } from "@/lib/seo";
import { locales } from "@/lib/site-data";

// Date of the latest site-wide metadata update. Advance when content changes;
// don't use request/build time to imply that unchanged content was modified.
const lastModified = "2026-12-25";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    // "/" only redirects to /ko or /en (by cookie or Accept-Language), so it is the x-default alternate, not an entry.
    ...locales.flatMap((locale): MetadataRoute.Sitemap => [
      {
        url: `${siteUrl}/${locale}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 1,
        alternates: { languages: languageAlternates() },
      },
      ...publicSections.map((section): MetadataRoute.Sitemap[number] => ({
        url: `${siteUrl}/${locale}/${section}`,
        lastModified,
        changeFrequency: section === "news" || section === "schedule" ? "weekly" : "monthly",
        priority: section === "about" || section === "programs" ? 0.8 : 0.6,
        alternates: { languages: languageAlternates(`/${section}`) },
      })),
      ...getPrograms(locale).map((program): MetadataRoute.Sitemap[number] => ({
        url: `${siteUrl}/${locale}/programs/${program.slug}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: { languages: languageAlternates(`/programs/${program.slug}`) },
      })),
      ...projectList.map((project): MetadataRoute.Sitemap[number] => ({
        url: `${siteUrl}/${locale}/programs/chip-design/${project.slug}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: { languages: languageAlternates(`/programs/chip-design/${project.slug}`) },
      })),
      // An album's photos are published once, after the event: its last day is the best revision date there is.
      ...galleryEvents.map((event): MetadataRoute.Sitemap[number] => ({
        url: `${siteUrl}/${locale}/gallery/${event.slug}`,
        lastModified: event.end ?? event.start,
        changeFrequency: "yearly",
        priority: 0.5,
        alternates: { languages: languageAlternates(`/gallery/${event.slug}`) },
      })),
    ]),
  ];
}
