import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { languageGateMetadata } from "@/lib/seo";
import { OrganizationJsonLd } from "@/components/organization-json-ld";
import "../globals.css";
import "../design-system.css";
import { mono, themeScript } from "@/lib/fonts";

export const metadata = languageGateMetadata;

export default function LanguageGateLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko" className={mono.variable} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body><OrganizationJsonLd />{children}</body></html>;
}
