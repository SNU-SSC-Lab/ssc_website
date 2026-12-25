import Image from "next/image";
import Link from "next/link";
import { RecruitmentCta } from "@/components/recruitment-cta";
import { RelatedPrograms } from "@/components/related-programs";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { BoardDiagram, CardDiagram, CheckOrderDiagram } from "@/components/projects-diagrams";
import {
  commonPins, deviceTeam, overview, projects, relatedActivity, STEPS, timeline, verificationFlow,
  type Project, type Text,
} from "@/data/projects";
import type { ProgramDetail } from "@/lib/program-data";
import type { Locale } from "@/lib/site-data";

// The chip-design program (/programs/chip-design) is the MyChip project: spec block, timeline, the shared design method with two figures,
// then one card per chip (V-Core, P-Core), the device team, and a related talk. A server component on purpose: the
// data file also holds each number's source path and a hidden member list, and neither may reach the browser.

const CH = "2.2";   // the program's number: programs are chapter 2, chip design is the second

function ProjectCard({ locale, project, n, fig }: { locale: Locale; project: Project; n: string; fig: string }) {
  const ko = locale === "ko";
  const tx = (t: Text) => t[locale];
  const steps = STEPS[project.track];
  const trackName = project.track === "v-core" ? "V-Core" : "P-Core";
  return <article className="pj-card" aria-labelledby={`pj-${project.id}`}>
    <header className="pj-card__head">
      <p className="pj-card__n">{n}<span>{trackName} · {project.code}</span></p>
      <h3 id={`pj-${project.id}`}>{ko ? project.title_ko : project.title_en}</h3>
      <p className="pj-card__summary">{ko ? project.summary_ko : project.summary_en}</p>
    </header>

    <div className="pj-stage">
      <ol className="pj-stage__steps" aria-label={ko ? "진행 단계" : "Progress"}>
        {steps.map((step, i) => <li key={step.en} className={i <= project.stage.step ? "is-done" : undefined}
          aria-current={i === project.stage.step ? "step" : undefined}>{tx(step)}</li>)}
      </ol>
      <p className="pj-stage__label"><b>{tx(project.stage.label)}</b><span>{tx(project.status)}</span></p>
    </div>

    <p className="pj-card__intro">{ko ? project.intro_ko : project.intro_en}</p>

    <figure className="pj-card__diagram">
      <div className="pj-card__diagram-box"><CardDiagram locale={locale} id={project.id} /></div>
      <figcaption><small>Fig. {fig}</small>{tx(project.diagram.basis)}</figcaption>
    </figure>

    {project.image && <figure className="pj-card__fig">
      <div className="pj-card__photo"><Image src={project.image.src} alt={tx(project.image.alt)} fill sizes="(max-width: 900px) 100vw, 40vw" /></div>
    </figure>}

    <dl className="pj-metrics">
      {project.metrics.map((m) => <div key={m.label.en}>
        <dt>{tx(m.label)}</dt>
        <dd><b>{tx(m.value)}</b><small>{tx(m.note)}</small></dd>
      </div>)}
    </dl>

    <p className="pj-card__team">{ko ? `팀원 ${project.memberCount}명` : `${project.memberCount} members`}</p>
  </article>;
}

export function ProjectsPage({ locale, program }: { locale: Locale; program: ProgramDetail }) {
  const ko = locale === "ko";
  const tx = (t: Text) => t[locale];
  const vcore = projects.filter((p) => p.track === "v-core");
  const pcore = projects.filter((p) => p.track === "p-core");
  const t = ko
    ? {
      timeline: "타임라인", method: "공통 설계 방식", vcore: "V-Core · 영상 연산 칩", pcore: "P-Core · 전원 기준 회로 칩",
      device: "공정소자팀", related: "관련 활동",
      methodLead: "디지털 칩 네 개는 모두 같은 13핀 공통 인터페이스(CLK·RST_N·4비트 입출력과 valid/ready)를 따릅니다. 목표는 칩을 각각 만든 뒤 한 보드 위에서 FPGA와 이어, 여러 칩을 함께 동작시키는 것입니다.",
      pins: "공통 13핀", flow: "검증 흐름",
      flowLead: "모든 칩은 같은 순서로 확인합니다. 먼저 Python으로 '정답'을 계산하는 모델을 만들고, 설계한 회로가 단계마다 그 정답과 비트 단위로 같은지 비교합니다.",
      fig1: "보드 연결. 실선은 모든 디지털 칩이 따르는 공통 13핀, 점선은 아직 정하지 않은 연결입니다.",
      fig2: "칩 하나를 검사하는 순서. 팀이 설계를 바꿀 때마다 같은 정답 모델과 시험기로 자동 확인합니다.",
      disclaimer: "카드의 수치는 모두 설계 단계의 시뮬레이션·합성·검증 도구 결과이며, 실리콘 측정값이 아닙니다. 수치마다 어떤 결과인지(공정 corner 포함)를 옆에 적었습니다.",
      vcoreLead: "카메라 영상에서 특징을 뽑고, 비교하고, 가중합을 구하는 디지털 칩입니다.",
      pcoreLead: "칩에 안정적인 기준전압과 전원을 공급하는 아날로그 회로입니다.",
      dateLabel: "날짜",
    }
    : {
      timeline: "Timeline", method: "Shared design method", vcore: "V-Core · image-processing chips", pcore: "P-Core · power-reference chips",
      device: "Process & device team", related: "Related activity",
      methodLead: "All four digital chips keep the same 13-pin interface (CLK, RST_N, 4-bit input and output with valid/ready). The goal is to build each chip on its own, then connect them to an FPGA on one board and run them together.",
      pins: "The 13 common pins", flow: "Verification flow",
      flowLead: "Every chip is checked in the same order. A Python model computes the right answer first, and at each step the circuit has to match it bit for bit.",
      fig1: "Board connections. Solid lines are the 13 pins every digital chip shares; dashed lines are connections not decided yet.",
      fig2: "The order a chip is checked in. Every time a team changes its design, the same reference model and tester check it automatically.",
      disclaimer: "Every number on the cards is a design-stage result from simulation, synthesis or a verification tool, not a silicon measurement. Each one says what kind of result it is, corner included.",
      vcoreLead: "Digital chips that extract features from camera images, compare them and compute weighted sums.",
      pcoreLead: "Analog circuits that give a chip a steady reference voltage and supply.",
      dateLabel: "Date",
    };
  const spec: [string, string][] = overview.facts.map(({ k, v }) => [tx(k), tx(v)]);

  return <>
    <SiteHeader locale={locale} path={`/programs/${program.slug}`} />
    <main className="ds-page projects-v3">
      <section className="ds-head" aria-labelledby="projects-title"><div className="container">
        <p className="eyebrow"><Link className="ds-back" href={`/${locale}/programs`}>2 / PROGRAMS</Link> / {program.category.toUpperCase()} · {program.tag.toUpperCase()}</p>
        <div className="ds-head__grid">
          <div><h1 id="projects-title">{tx(overview.title)}</h1><p className="ds-head__lead">{tx(overview.summary)}</p></div>
          <dl className="ds-spec pj-spec">{spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div></section>

      <section className="ds-section ds-section--quote" aria-label={ko ? "동아리 비전" : "Club vision"}><div className="container">
        <p className="eyebrow">{CH}.1 / VISION</p>
        <p className="ds-quote pj-vision">“{tx(overview.vision)}”</p>
      </div></section>

      <section className="ds-section" aria-labelledby="pj-timeline-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{CH}.2 / TIMELINE</p><h2 id="pj-timeline-title">{t.timeline}</h2></header>
        <ol className="pj-timeline">
          {timeline.map((item, i) => <li key={item.when.en} className={i === timeline.length - 1 ? "is-future" : undefined}>
            <span className="pj-timeline__when">{tx(item.when)}</span>
            <span className="pj-timeline__what">{tx(item.what)}</span>
          </li>)}
        </ol>
      </div></section>

      <section className="ds-section" aria-labelledby="pj-method-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{CH}.3 / METHOD</p><h2 id="pj-method-title">{t.method}</h2></header>
        <p className="ds-big pj-lead">{t.methodLead}</p>

        <div className="pj-method">
          <div>
            <h3 className="pj-subhead">{t.pins}</h3>
            <ul className="pj-pins">
              {commonPins.map((pin) => <li key={pin.name}>
                <code>{pin.name}</code>
                <span className={`pj-pins__dir pj-pins__dir--${pin.dir}`}>{pin.dir === "in" ? "IN" : "OUT"}</span>
                <span>{tx(pin.desc)}</span>
              </li>)}
            </ul>
            <p className="pj-pins__count">{ko ? "1 + 1 + 4 + 1 + 1 + 4 + 1 = 13핀" : "1 + 1 + 4 + 1 + 1 + 4 + 1 = 13 pins"}</p>
          </div>
          <figure className="pj-fig">
            <div className="pj-fig__scroll"><BoardDiagram locale={locale} id="pj-board" /></div>
            <figcaption><small>Fig. {CH}.1</small>{t.fig1}</figcaption>
          </figure>
        </div>

        <h3 className="pj-subhead">{t.flow}</h3>
        <p className="pj-flow__lead">{t.flowLead}</p>
        <ol className="pj-flow">{verificationFlow.map((step, i) => <li key={step.en}><span>{String(i + 1).padStart(2, "0")}</span>{tx(step)}</li>)}</ol>

        <figure className="pj-fig pj-fig--wide">
          <div className="pj-fig__scroll"><CheckOrderDiagram locale={locale} id="pj-check" /></div>
          <figcaption><small>Fig. {CH}.2</small>{t.fig2}</figcaption>
        </figure>
      </div></section>

      <section className="ds-section" aria-labelledby="pj-vcore-title"><div className="container">
        <header className="ds-section__head pj-group-head">
          <div><p className="eyebrow">{CH}.4 / V-CORE</p><h2 id="pj-vcore-title">{t.vcore}</h2></div>
          <p>{t.vcoreLead}</p>
        </header>
        <p className="pj-disclaimer">{t.disclaimer}</p>
        <div className="pj-cards">{vcore.map((p, i) => <ProjectCard key={p.id} locale={locale} project={p} n={`${CH}.4.${i + 1}`} fig={`${CH}.${3 + i}`} />)}</div>
      </div></section>

      <section className="ds-section" aria-labelledby="pj-pcore-title"><div className="container">
        <header className="ds-section__head pj-group-head">
          <div><p className="eyebrow">{CH}.5 / P-CORE</p><h2 id="pj-pcore-title">{t.pcore}</h2></div>
          <p>{t.pcoreLead}</p>
        </header>
        <div className="pj-cards">{pcore.map((p, i) => <ProjectCard key={p.id} locale={locale} project={p} n={`${CH}.5.${i + 1}`} fig={`${CH}.${3 + vcore.length + i}`} />)}</div>
      </div></section>

      <section className="ds-section" aria-labelledby="pj-device-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{CH}.6 / PROCESS &amp; DEVICE</p><h2 id="pj-device-title">{t.device}</h2></header>
        <article className="pj-card pj-card--note" aria-label={tx(deviceTeam.title)}>
          <p className="pj-card__n">{CH}.6.1<span>{tx(deviceTeam.title)}</span></p>
          <p className="pj-card__note">{tx(deviceTeam.body)}</p>
          <p className="pj-card__team"><Link className="ds-back" href={`/${locale}/programs/process-device`}>{ko ? "공정·소자 프로젝트 보기 →" : "Process & Device Project →"}</Link></p>
        </article>
      </div></section>

      <section className="ds-section" aria-labelledby="pj-related-title"><div className="container">
        <header className="ds-section__head"><p className="eyebrow">{CH}.7 / RELATED</p><h2 id="pj-related-title">{t.related}</h2></header>
        <dl className="pj-related">
          <div><dt>{t.dateLabel}</dt><dd><time dateTime={relatedActivity.date}>{relatedActivity.date}</time></dd></div>
          <div><dt>{ko ? "발표" : "Talk"}</dt><dd>{tx(relatedActivity.title)}</dd></div>
          <div><dt>{ko ? "주제" : "Topic"}</dt><dd>{tx(relatedActivity.topic)}</dd></div>
        </dl>
        <p className="pj-related__note">{tx(relatedActivity.note)}</p>
      </div></section>

      <RelatedPrograms locale={locale} currentSlug={program.slug} index={8} chapter={CH} />
      <RecruitmentCta locale={locale} />
    </main>
    <SiteFooter locale={locale} />
  </>;
}
