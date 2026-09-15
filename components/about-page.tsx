import { DetailPageHero } from "@/components/detail-page-hero";
import { RecruitmentCta } from "@/components/recruitment-cta";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { landing, type Locale } from "@/lib/landing-data";

export function AboutPage({ locale }: { locale: Locale }) {
  const home = landing[locale];
  const copy = locale === "ko"
    ? { eyebrow: "ABOUT SSC", title: "Study를 넘어, Technical Output으로.", summary: "SNU SemiCon은 다양한 전공의 서울대학교 학부생들이 반도체를 탐구하고, 질문을 실제 technical output으로 연결하는 student-led Research & Engineering Studio입니다.", values: "Study → Design → Build → Evidence", mission: "질문을 설계로, 설계를 구현으로", missionBody: "Device·Circuit부터 EDA·Process·System까지 폭넓게 다루며, 프로젝트에 따라 simulation·design에서 fabrication·measurement까지 확장합니다.\n\n과정과 결과를 재현 가능한 evidence로 남기고, 왜 그렇게 설계했는지 설명할 수 있는 Engineering을 지향합니다.", faq: "자주 묻는 질문" }
    : { eyebrow: "ABOUT SSC", title: "Learn, build, and connect together.", summary: "SNU SemiCon is a Seoul National University student community for exploring semiconductors, designing with intent, and growing together.", values: "How we work together", mission: "Beyond majors and experience levels", missionBody: "From first questions to deeper technical challenges, we connect different perspectives and help one another take the next step.", faq: "Frequently asked questions" };

  return <>
    <SiteHeader locale={locale} path="/about" />
    <main className="detail-page about-detail">
      <DetailPageHero eyebrow={copy.eyebrow} index="00" title={copy.title} summary={copy.summary} />
      <section className="detail-section" aria-labelledby="about-values-title">
        <div className="container">
          <header className="detail-section__header"><p className="eyebrow">01 / LEARN · BUILD · CONNECT</p><h2 id="about-values-title">{copy.values}</h2></header>
          <div className="detail-card-grid detail-card-grid--three">
            {home.about.values.map((value, index) => <article className="detail-card" key={value.title}>
              <p className="eyebrow">{String(index + 1).padStart(2, "0")}</p><h3>{value.title}</h3><p>{value.description}</p>
            </article>)}
          </div>
        </div>
      </section>
      <section className="detail-section detail-section--surface" aria-labelledby="about-mission-title">
        <div className="container detail-intro">
          <div><p className="eyebrow">02 / OUR MISSION</p><h2 id="about-mission-title">{copy.mission}</h2></div>
          <p style={{ whiteSpace: "pre-line" }}>{copy.missionBody}</p>
        </div>
      </section>
      <section className="detail-section" aria-labelledby="about-faq-title">
        <div className="container">
          <header className="detail-section__header"><p className="eyebrow">03 / FAQ</p><h2 id="about-faq-title">{copy.faq}</h2></header>
          <div className="detail-faq">
            {home.faq.map((item, index) => <article key={item.question}>
              <span>{String(index + 1).padStart(2, "0")}</span><div><h3>{item.question}</h3><p>{item.answer}</p></div>
            </article>)}
          </div>
        </div>
      </section>
      <RecruitmentCta locale={locale} />
    </main>
    <SiteFooter locale={locale} />
  </>;
}
