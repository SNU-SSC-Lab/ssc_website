import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { UpcomingSchedule } from "@/components/upcoming-schedule";
import { landing, type Locale } from "@/lib/landing-data";
import { getHomeUiCopy } from "@/lib/home-ui-copy.mjs";
import "./home-page.module.css";

export function HomePage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const ui = getHomeUiCopy(locale);
  return <div className="site-shell home-only">
    <SiteHeader locale={locale} />
    <main><section className="hero-v2" aria-labelledby="hero-title">
          <div className="hero-v2__grid" aria-hidden="true" />
          <div className="hero-v2__orb hero-v2__orb--one" />
          <div className="hero-v2__orb hero-v2__orb--two" />
          <div className="hero-v2__otter" aria-hidden="true">
            <Image
              src="/images/brand/otter-hero-alpha.png"
              alt=""
              fill
              preload
              quality={90}
              sizes="(max-width: 530px) 92vw, (max-width: 800px) 490px, (max-width: 1535px) 58vw, 890px"
              style={{ objectFit: "contain" }}
            />
          </div>
          <div className="container hero-v2__content">
            <p className="kicker">SNU SEMICON · EST. 2025</p>
            <h1 id="hero-title">{copy.hero.title}</h1>
            <p className="hero-v2__lede">{copy.hero.lede}</p>
            <div className="hero-v2__actions">
              <Link className="cta cta--solid" href={`/${locale}/programs`}>{copy.hero.primary} <span>↗</span></Link>
              <Link className="cta cta--ghost" href={`/${locale}/about`}>{copy.hero.secondary}</Link>
            </div>
            <div className="hero-v2__metrics" aria-label={ui.highlights}>
              {copy.metrics.map(([number, label]) => <div key={label}><strong>{number}</strong><span>{label}</span></div>)}
            </div>
          </div>
          <div className="hero-v2__circuit" aria-hidden="true"><span /><span /><span /><span /></div>
          <Link className="scroll-cue" href={`/${locale}/about`}><span />{locale === "ko" ? "SSC 알아보기 →" : "EXPLORE SSC →"}</Link>
        </section>
        <UpcomingSchedule locale={locale} /></main>
    <SiteFooter locale={locale} />
  </div>;
}
