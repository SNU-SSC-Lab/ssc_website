import { SceneScroll } from "@/components/chip/scene-scroll";
import Image from "next/image";
import Link from "next/link";
import { SscWordmark } from "@/components/brand/ssc-wordmark";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { UpcomingSchedule } from "@/components/upcoming-schedule";
import { HomeReveal } from "@/components/chip/home-reveal";
import { landing, type Locale } from "@/lib/landing-data";
import { storyCopy } from "@/lib/chip/story-copy";
import "./home-page.module.css";

// The landing page sits over the chip stage (components/chip/chip-stage.tsx): the hero, then three story
// sections that move the camera (whole die → routing up close → the wafer), then the schedule and footer.
// "*word*" in the copy is set heavier than the rest of the line: the headings mix a light and a bold weight.
const emph = (s: string) => s.split(/\*(.+?)\*/).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

export function HomePage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const story = storyCopy[locale];
  return <HomeReveal>
    <div className="chip-shade" aria-hidden="true" />
    <SiteHeader locale={locale} />
    <main>
      <section className="chip-hero" aria-labelledby="hero-title">
        <div className="container chip-hero__copy">
          <div className="chip-lockup">
            <Image className="chip-lockup__snu" src="/images/brand/snu-emblem.png" alt={locale === "ko" ? "서울대학교" : "Seoul National University"} width={44} height={46} loading="eager" />
            <span className="chip-lockup__rule" aria-hidden="true" />
            <SscWordmark className="chip-lockup__ssc" label="SNU SemiCon (SSC)" />
            <span className="chip-lockup__name">{story.lockup}</span>
          </div>
          <h1 id="hero-title" lang="en" aria-label={story.slogan.replace(/\n/g, " ")}>
            {story.slogan.split("\n").map((line, lineIndex) => <span className="chip-cut" key={line} aria-hidden="true"><span data-line>
              {Array.from(line).map((letter, index) => <span className="chip-letter" key={index} style={{ animationDelay: `${80 + lineIndex * 180 + index * 18}ms` }}>{letter === " " ? "\u00a0" : letter}</span>)}
            </span></span>)}
          </h1>
          {story.sub && <p className="chip-hero__sub">{emph(story.sub)}</p>}
          <p className="chip-hero__lede">{copy.hero.lede}</p>
          <div className="chip-hero__actions">
            <Link className="cta cta--solid" href={`/${locale}/programs`}>{copy.hero.primary} <span aria-hidden="true">→</span></Link>
            <Link className="cta cta--line" href={`/${locale}/about`}>{copy.hero.secondary}</Link>
          </div>
          <dl className="chip-readout">
            <div><dt>{story.readout.die}</dt><dd><span data-count="1900" data-pad="4">0000</span> µm</dd></div>
            <div><dt>{story.readout.wires}</dt><dd data-count="5781" data-pad="4">0000</dd></div>
            <div><dt>{story.readout.metals}</dt><dd data-count="3">0</dd></div>
            <div><dt>{story.readout.signal}</dt><dd className="chip-readout__live">{story.readout.live}</dd></div>
          </dl>
        </div>
      </section>

      <section className="chip-story" aria-labelledby="story-about"><div className="container"><div className="chip-story__in">
        <p className="kicker">{story.about.kicker}</p>
        <h2 id="story-about">{emph(story.about.title)}</h2>
        <p className="chip-story__body">{story.about.body}</p>
        <div className="chip-stats">{story.about.stats.map(([n, label]) => <div key={label}><b>{n}</b><span>{label}</span></div>)}</div>
      </div></div></section>

      <section className="chip-story" aria-labelledby="story-design"><div className="container"><div className="chip-story__in">
        <p className="kicker">{story.design.kicker}</p>
        <h2 id="story-design">{emph(story.design.title)}</h2>
        <p className="chip-story__body">{story.design.body}</p>
        <ol className="chip-rows">{story.design.rows.map(([title, text], i) => <li key={title}>
          <i>{String(i + 1).padStart(2, "0")}</i><span><b>{title}</b><small>{text}</small></span>
        </li>)}</ol>
      </div></div></section>

      <section className="chip-story" aria-labelledby="story-process"><div className="container"><div className="chip-story__in">
        <p className="kicker">{story.process.kicker}</p>
        <h2 id="story-process">{emph(story.process.title)}</h2>
        <p className="chip-story__body">{story.process.body}</p>
        <ol className="chip-steps">{story.process.steps.map(([name, value], i) => <li className="chip-step" key={name}>
          <span className="chip-step__box" aria-hidden="true" /><code>STEP {String(i + 1).padStart(2, "0")}</code><span>{name}</span><time>{value}</time>
        </li>)}</ol>
      </div></div></section>
      <div className="chip-story__tail" aria-hidden="true" />

      <UpcomingSchedule locale={locale} />
    </main>
    <SiteFooter locale={locale} />
    <SceneScroll />
  </HomeReveal>;
}
