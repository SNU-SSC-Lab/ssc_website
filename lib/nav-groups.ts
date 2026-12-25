import { landing, type Locale } from "@/lib/landing-data";

/** The site's pages in their three groups: the header menu and the footer's site map show the same list. */
export function getNavGroups(locale: Locale): { key: "ssc" | "activity" | "infra"; label: string; items: [href: string, label: string][] }[] {
  const { nav, navGroups } = landing[locale];
  return [
    { key: "ssc", label: navGroups.ssc,
      items: [["/about", nav.about], ["/members", locale === "ko" ? "멤버" : "Members"], ["/contact", nav.contact]] },
    { key: "activity", label: navGroups.activity,
      items: [["/programs", nav.programs], ["/schedule", nav.schedule], ["/gallery", nav.gallery], ["/news", nav.news]] },
    { key: "infra", label: navGroups.infra, items: [["/server", nav.server]] },
  ];
}
