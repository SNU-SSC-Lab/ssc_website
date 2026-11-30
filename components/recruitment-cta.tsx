import type { Locale } from "@/lib/site-data";

export function RecruitmentCta({ locale }: { locale: Locale }) {
  const copy = locale === "ko"
    ? { eyebrow: "다음 모집", title: "SSC와 다음 회로를 함께 그려보세요.", body: "2026 하반기(2기) 모집은 마감했습니다. 다음 모집은 인스타그램과 소식에서 가장 먼저 알려 드립니다.", action: "인스타그램 @snu.ssc" }
    : { eyebrow: "NEXT RECRUITMENT", title: "Design the next circuit with SSC.", body: "Fall 2026 recruitment is closed. The next round is announced first on Instagram and in our news.", action: "Instagram @snu.ssc" };

  return <section className="recruitment-cta" aria-labelledby="recruitment-title">
    <div className="container recruitment-cta__inner">
      <div>
        <p className="eyebrow">{copy.eyebrow}</p>
        <h2 id="recruitment-title">{copy.title}</h2>
        <p>{copy.body}</p>
      </div>
      <a className="recruitment-cta__link" href="https://www.instagram.com/snu.ssc/" target="_blank" rel="noopener noreferrer">
        {copy.action} <span aria-hidden="true">↗</span><span className="sr-only"> ({locale === "ko" ? "새 탭에서 열림" : "opens in a new tab"})</span>
      </a>
    </div>
  </section>;
}
