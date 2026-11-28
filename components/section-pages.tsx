"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { landing, type Locale } from "@/lib/landing-data";
import { closeOverlayOnEscape } from "@/lib/overlay-state.mjs";
import { filterPrograms } from "@/lib/program-filter.mjs";
import { getProgram, getPrograms } from "@/lib/program-data";
import { resolveNotice } from "@/lib/notice-resolver.mjs";
import { observeRevealNodes } from "@/lib/reveal-observer.mjs";
import { getHomeUiCopy } from "@/lib/home-ui-copy.mjs";
import { GalleryEventGrid } from "@/components/gallery-event-grid";
import { galleryEvents } from "@/lib/gallery-data";
import "./home-page.module.css";

function useReveal() {
  useEffect(() => {
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
      },
      { threshold: 0.12 },
    );
    const observe = (node: Element) => intersectionObserver.observe(node);

    document.querySelectorAll<HTMLElement>("[data-reveal]").forEach(observe);

    const mutationObserver = new MutationObserver((records) => {
      const addedNodes = records.flatMap((record) => Array.from(record.addedNodes));
      observeRevealNodes(addedNodes, observe);
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, []);
}


export function SectionPage({ locale, path, children }: { locale: Locale; path: string; children: ReactNode }) {
  useReveal();
  return <div className="site-shell">
    <SiteHeader locale={locale} path={path} />
    <main className="section-page">{children}</main>
    <SiteFooter locale={locale} />
  </div>;
}

// each program's figure is a different crop of team 05's chip (the abstracted render in public/chip)
const programSlugsInOrder = ["study", "chip-design", "technical-workshop", "industry-visit"];
const PROGRAM_FIGURES: CSSProperties[] = [
  { backgroundImage: "url(/chip/core-base.webp)", backgroundSize: "260%", backgroundPosition: "42% 46%" },
  { backgroundImage: "url(/chip/core-base.webp)", backgroundSize: "420%", backgroundPosition: "70% 30%" },
  { backgroundImage: "url(/chip/die-base.webp)", backgroundSize: "330%", backgroundPosition: "6% 52%" },
  { backgroundImage: "url(/chip/die-base.webp)", backgroundSize: "300%", backgroundPosition: "96% 4%" },
];

export function ProgramsPage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const ui = getHomeUiCopy(locale);
  const [program, setProgram] = useState("All");
  const [active, setActive] = useState(0);
  const programs = getPrograms(locale);
  const filteredPrograms = filterPrograms(programs, program) as typeof programs;
  return <SectionPage locale={locale} path="/programs"><section id="programs" className="section-v2 programs-v2">
          <div className="container section-intro" data-reveal>
            <div><p className="kicker">02 / PROGRAMS</p><h1>{copy.programSection.title}</h1></div>
            <p>{copy.programSection.description}</p>
          </div>
          <div className="container">
            <div className="filter-row" aria-label={ui.programFilter}>
              {copy.categories.map((category) => (
                <button
                  key={category}
                  className={program === category ? "is-active" : ""}
                  aria-pressed={program === category}
                  onClick={() => { setProgram(category); setActive(0); }}
                >
                  {category}
                </button>
              ))}
            </div>
            {/* vertical tabs: the list on the left, a figure of the chip on the right that follows the pointer */}
            <div className="prog-split">
              <ol className="prog-list">
                {filteredPrograms.map((item, i) => (
                  <li key={item.slug}>
                    <Link className={`prog-row${i === Math.min(active, filteredPrograms.length - 1) ? " is-active" : ""}`} href={`/${locale}/programs/${item.slug}`}
                          onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>
                      <span className="prog-row__n">2.{i + 1}</span>
                      <span className="prog-row__body"><small>{item.category} · {item.tag}</small><b>{item.title}</b><span>{item.summary}</span></span>
                      <i aria-hidden="true">→</i>
                    </Link>
                  </li>
                ))}
              </ol>
              <figure className="prog-fig" aria-hidden="true">
                {filteredPrograms.map((item, i) => (
                  <div key={item.slug} className={`prog-fig__panel${i === Math.min(active, filteredPrograms.length - 1) ? " is-active" : ""}`}
                       style={PROGRAM_FIGURES[programSlugsInOrder.indexOf(item.slug) % PROGRAM_FIGURES.length]}>
                    <b>{item.index}</b>
                  </div>
                ))}
                <figcaption>Fig. 2.{Math.min(active, filteredPrograms.length - 1) + 1} — {filteredPrograms[Math.min(active, filteredPrograms.length - 1)]?.title}</figcaption>
              </figure>
            </div>
          </div>
        </section></SectionPage>;
}

export function GalleryPage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const ui = getHomeUiCopy(locale);
  const [galleryItem, setGalleryItem] = useState<(typeof copy.gallery)[number] | null>(null);
  const lastFocusedElement = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const close = (event: KeyboardEvent) => setGalleryItem((item) => closeOverlayOnEscape(item, event.key));
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    if (galleryItem) {
      document.body.classList.add("overlay-open");
      return () => document.body.classList.remove("overlay-open");
    }
    const trigger = lastFocusedElement.current;
    if (trigger) requestAnimationFrame(() => trigger.focus());
  }, [galleryItem]);
  return <SectionPage locale={locale} path="/gallery"><section id="gallery" className="section-v2 gallery-v2">
          <div className="container gallery-heading" data-reveal>
            <div><p className="kicker">04 / MOMENTS</p><h1>{copy.gallerySection.title}</h1></div>
            <p>{copy.gallerySection.description}</p>
          </div>
          {galleryEvents.length > 0 ? <GalleryEventGrid locale={locale} /> : <div className="container mosaic">
            {copy.gallery.map((item, index) => (
              <button
                className={`mosaic__item mosaic__item--${index + 1} ${item.visual ? "mosaic__item--visual" : ""}`}
                key={item.title}
                onClick={(event) => {
                  lastFocusedElement.current = event.currentTarget;
                  setGalleryItem(item);
                }}
                aria-label={`${ui.galleryDetails} ${item.title}`}
              >
                {item.image ? (
                  <Image src={item.image} alt={item.alt} fill sizes="(max-width: 700px) 100vw, 50vw" />
                ) : (
                  <div className="mosaic__circuit" aria-hidden="true">{String(index + 1).padStart(2, "0")}</div>
                )}
                <span><small>{item.label}</small><strong>{item.title}</strong><i>↗</i></span>
              </button>
            ))}
          </div>}
        </section>
    {galleryItem && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setGalleryItem(null)}>
          <section className="gallery-modal" role="dialog" aria-modal="true" aria-labelledby="gallery-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setGalleryItem(null)} aria-label={ui.closeModal}>×</button>
            {galleryItem.image && <div className="gallery-modal__image"><Image src={galleryItem.image} alt={galleryItem.alt} fill sizes="90vw" /></div>}
            <div><p className="kicker">{galleryItem.label}</p><h2 id="gallery-modal-title">{galleryItem.title}</h2><p>{galleryItem.detail}</p></div>
          </section>
        </div>
      )}
  </SectionPage>;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_NAMES = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
/** Notices grouped by month, newest month (and day) first. */
function groupByMonth<T extends { month: string; date: string }>(items: T[]) {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    const m = MONTHS.indexOf(item.month.toUpperCase());
    groups.set(m, [...(groups.get(m) ?? []), item]);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([m, list]) => ({
    mm: String(m + 1).padStart(2, "0"), name: MONTH_NAMES[m] ?? "", items: [...list].sort((a, b) => Number(b.date) - Number(a.date)),
  }));
}

export function NewsPage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const ui = getHomeUiCopy(locale);
  const [query, setQuery] = useState("");
  const [noticeType, setNoticeType] = useState("All");
  const notices = useMemo(
    () => copy.notices.map((notice) => resolveNotice(notice, locale, getProgram)),
    [copy.notices, locale],
  );
  const filteredNotices = useMemo(
    () => notices.filter(
      (item) => (noticeType === "All" || item.type === noticeType)
        && `${item.title} ${item.summary}`.toLowerCase().includes(query.toLowerCase()),
    ),
    [notices, noticeType, query],
  );

  return <SectionPage locale={locale} path="/news"><section id="news" className="section-v2 news-v2">
          <div className="container section-intro" data-reveal>
            <div><p className="kicker">05 / NEWS</p><h1>{copy.newsSection.title}</h1></div>
            <p>{copy.newsSection.description} <Link className="news-schedule-link" href={`/${locale}/schedule`}>{locale === "ko" ? "일정 보기 →" : "View schedule →"}</Link></p>
          </div>
          <div className="container news-controls">
            <label className="search-field">
              <span>⌕</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.searchPlaceholder} aria-label={ui.searchNews} />
            </label>
            <div className="notice-filter">
              {copy.noticeTypes.map((type) => (
                <button key={type} onClick={() => setNoticeType(type)} className={noticeType === type ? "is-active" : ""}>{type}</button>
              ))}
            </div>
          </div>
          {/* a revision history: newest month first, each entry dated like a datasheet revision */}
          <div className="container rev-log">
            {groupByMonth(filteredNotices).map(({ mm, name, items }) => <section key={mm} className="rev-month">
              <h2>2026 · {mm}<small>{name}</small></h2>
              <div>{items.map((item) => {
                const content = (
                  <>
                    <time>{mm}.{item.date}<small>REV 26.{mm}.{item.date}</small></time>
                    <div><h3>{item.title}</h3><p>{item.summary}</p>
                      {item.actionLabel && <span className="rev-entry__action">{item.actionLabel}</span>}</div>
                    <span className={`notice-tag notice-tag--${item.type === "Event" ? "event" : "notice"}`}>{item.type}</span>
                  </>
                );
                if (!item.href) return <article key={item.title} className="rev-entry">{content}</article>;
                if (item.external) return <a key={item.title} className="rev-entry" href={item.href} target="_blank" rel="noopener noreferrer">{content}</a>;
                return <Link key={item.title} className="rev-entry" href={item.href}>{content}</Link>;
              })}</div>
            </section>)}
            {filteredNotices.length === 0 && <p className="empty-state">{ui.emptyState}</p>}
          </div>
        </section></SectionPage>;
}

export function ContactPage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const [faq, setFaq] = useState<number | null>(0);
  return <SectionPage locale={locale} path="/contact"><section id="contact" className="contact-v2">
          <div className="container contact-v2__inner" data-reveal>
            <p className="kicker">LET&apos;S CONNECT</p>
            <h1>{copy.contact.title}</h1>
            <p>{copy.contact.description}</p>
            <div>
              <a className="cta cta--light" href="mailto:snusemiconductor@gmail.com">{copy.contact.button} <span>↗</span></a>
              <a className="social-link" href="https://www.instagram.com/snu.ssc/" target="_blank" rel="noreferrer">Instagram ↗</a>
            </div>
          </div>
        </section>
    <section id="faq" className="section-v2 faq-v2">
          <div className="container faq-layout">
            <div data-reveal><p className="kicker">06 / FAQ</p><h2>{copy.faqSection.title}</h2><p>{copy.faqSection.description}</p></div>
            <div className="accordion" data-reveal>
              {copy.faq.map((item, index) => (
                <article key={item.question} className={faq === index ? "is-open" : ""}>
                  <h3><button onClick={() => setFaq(faq === index ? null : index)} aria-expanded={faq === index}>{item.question}<span>+</span></button></h3>
                  <div><p>{item.answer}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>
  </SectionPage>;
}
