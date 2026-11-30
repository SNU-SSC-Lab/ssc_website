import { RecruitmentCta } from "@/components/recruitment-cta";
import { ScrollWords } from "@/components/scroll-words";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { filterCompleteMemberEntries } from "@/lib/member-directory.mjs";
import { landing, type Locale } from "@/lib/landing-data";
import { getPrograms } from "@/lib/program-data";
import { memberGroups } from "@/lib/site-data";

// About, written like the first page of a datasheet: a spec block, a manifesto that lights up as you read,
// and how we work as numbered rows (no cards).
export function AboutPage({ locale }: { locale: Locale }) {
  const home = landing[locale];
  const members = memberGroups.filter((g) => g.key !== "past").reduce((n, g) => n + filterCompleteMemberEntries(g.members).length, 0);
  const programs = getPrograms(locale).length;
  const ko = locale === "ko";
  const copy = ko
    ? { title: "함께 배우고, 만들고, 연결합니다.", summary: "SNU SemiCon은 반도체를 더 깊이 탐구하고 직접 설계하며 성장하는 서울대학교 학생 커뮤니티입니다.",
        manifesto: "Manifesto", values: "함께하는 방식", mission: "처음 질문부터 깊은 고민까지",
        missionBody: "처음 시작하는 사람의 질문부터 깊어진 기술적 고민까지, 서로 다른 관점을 연결해 한 단계 더 나아갑니다.",
        spec: [["ORGANIZATION", "SNU SemiCon · 서울대학교"], ["AREAS", "Circuit Design · Process & Device"], ["MEMBERS", String(members)], ["PROGRAMS", String(programs).padStart(2, "0")]] }
    : { title: "Learn, build, and connect together.", summary: "SNU SemiCon is a Seoul National University student community for exploring semiconductors, designing with intent, and growing together.",
        manifesto: "Manifesto", values: "How we work", mission: "Beyond majors and experience levels",
        missionBody: "From first questions to deeper technical challenges, we connect different perspectives and help one another take the next step.",
        spec: [["ORGANIZATION", "SNU SemiCon · Seoul National University"], ["AREAS", "Circuit Design · Process & Device"], ["MEMBERS", String(members)], ["PROGRAMS", String(programs).padStart(2, "0")]] };

  return <>
    <SiteHeader locale={locale} path="/about" />
    <main className="ds-page about-v3">
      <section className="ds-head" aria-labelledby="about-title"><div className="container">
        <p className="eyebrow">1 / ABOUT SSC</p>
        <div className="ds-head__grid">
          <div><h1 id="about-title">{copy.title}</h1><p className="ds-head__lead">{copy.summary}</p></div>
          <dl className="ds-spec">{copy.spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div></section>

      <section className="ds-section" aria-labelledby="about-manifesto"><div className="container">
        <p className="eyebrow" id="about-manifesto">1.1 / {copy.manifesto.toUpperCase()}</p>
        <ScrollWords className="ds-manifesto" text={home.about.description} />
      </div></section>

      <section className="ds-section" aria-labelledby="about-values-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">1.2 / LEARN · BUILD · CONNECT</p><h2 id="about-values-title">{copy.values}</h2></header>
        <ol className="ds-rows">{home.about.values.map((v, i) => <li key={v.title}>
          <span className="ds-rows__n">{`1.2.${i + 1}`}</span>
          <h3>{v.title}</h3>
          <p>{v.description}</p>
        </li>)}</ol>
      </div></section>

      <section className="ds-section ds-section--quote" aria-labelledby="about-mission-title"><div className="container">
        <p className="eyebrow">1.3 / OUR MISSION</p>
        <h2 id="about-mission-title">{copy.mission}</h2>
        <p className="ds-quote">{copy.missionBody}</p>
      </div></section>
      <RecruitmentCta locale={locale} />
    </main>
    <SiteFooter locale={locale} />
  </>;
}
