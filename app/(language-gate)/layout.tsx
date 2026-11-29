import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "../globals.css";
import "../design-system.css";
import { mono, themeScript } from "@/lib/fonts";

const description = "서울대학교 반도체 학회 SNU SemiCon. 배우고, 만들고, 연결하며 반도체의 내일을 설계합니다.";

export const metadata: Metadata = {
  metadataBase: new URL("https://ssc-website-black.vercel.app"),
  title: "SNU SemiCon",
  description,
  openGraph: {
    title: "SNU SemiCon",
    description,
    type: "website",
    locale: "ko_KR",
  },
  robots: { index: true, follow: true },
};

export default function LanguageGateLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko" className={mono.variable} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body>{children}</body></html>;
}
