"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LineFigure, programFigure } from "@/components/line-figures";
import { PageHead } from "@/components/page-head";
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
import { eventDate } from "@/lib/gallery.mjs";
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

export function ProgramsPage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const ui = getHomeUiCopy(locale);
  const [program, setProgram] = useState("All");
  const [active, setActive] = useState(0);
  const programs = getPrograms(locale);
  const filteredPrograms = filterPrograms(programs, program) as typeof programs;
  return <SectionPage locale={locale} path="/programs">
        <PageHead id="programs-title" label="2 / PROGRAMS" title={copy.programSection.title} lead={copy.programSection.description}
          spec={[["PROGRAMS", String(programs.length).padStart(2, "0")], ["CATEGORIES", copy.categories.slice(1).join(" · ")]]} />
        <section id="programs" className="section-v2 programs-v2">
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
                  /* the program's own photo (program-data images[0]); until one exists, its line drawing */
                  <div key={item.slug} className={`prog-fig__panel${item.images?.[0] ? "" : " prog-fig__panel--empty"}${i === Math.min(active, filteredPrograms.length - 1) ? " is-active" : ""}`}>
                    {item.images?.[0]
                      ? <Image src={item.images[0].src} alt="" fill sizes="(max-width: 900px) 0px, 46vw" />
                      : programFigure[item.slug]
                        ? <LineFigure name={programFigure[item.slug]} />
                        : <span>{locale === "ko" ? "활동 사진 준비 중" : "Photo to come"}</span>}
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
  return <SectionPage locale={locale} path="/gallery">
        <PageHead id="gallery-title" label="4 / GALLERY" title={copy.gallerySection.title} lead={copy.gallerySection.description}
          spec={galleryEvents.length > 0 ? [
            ["ALBUMS", String(galleryEvents.length).padStart(2, "0")],
            ["PHOTOS", String(galleryEvents.reduce((n, event) => n + event.photos.length, 0)).padStart(2, "0")],
            ["LATEST", eventDate(galleryEvents[0])],
          ] : undefined} />
        <section id="gallery" className="section-v2 gallery-v2">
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
                {/* a figure on the sheet: the photo, and its caption under it (not over it) */}
                <span className={`mosaic__photo${item.image ? "" : " mosaic__photo--empty"}`}>
                  {item.image
                    ? <Image src={item.image} alt={item.alt} fill sizes="(max-width: 700px) 100vw, 50vw" />
                    : <em aria-hidden="true">{locale === "ko" ? "사진 준비 중" : "Photo to come"}</em>}
                </span>
                <span className="mosaic__cap"><small>Fig. 4.{index + 1} · {item.label}</small><strong>{item.title}</strong><i aria-hidden="true">↗</i></span>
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

  const latest = groupByMonth(notices)[0];
  return <SectionPage locale={locale} path="/news">
        <PageHead id="news-title" label="5 / NEWS" title={copy.newsSection.title}
          lead={<>{copy.newsSection.description} <Link className="news-schedule-link" href={`/${locale}/schedule`}>{locale === "ko" ? "일정 보기 →" : "View schedule →"}</Link></>}
          spec={[["UPDATES", String(notices.length).padStart(2, "0")], ...(latest ? [["LATEST", `2026.${latest.mm}.${latest.items[0].date}`]] : [])]} />
        <section id="news" className="section-v2 news-v2">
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

const SSC_EMAIL = "snusemiconductor@gmail.com";

// Contact as the last page of the datasheet: the ways to reach SSC as a pin table, then the FAQ as numbered rows.
export function ContactPage({ locale }: { locale: Locale }) {
  const copy = landing[locale];
  const ko = locale === "ko";
  const [faq, setFaq] = useState<number | null>(0);
  const [copied, setCopied] = useState(false);
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(SSC_EMAIL); setCopied(true); window.setTimeout(() => setCopied(false), 2200); }
    catch { window.location.href = `mailto:${SSC_EMAIL}`; }
  };
  const newTab = ko ? " (새 탭에서 열림)" : " (opens in a new tab)";
  return <SectionPage locale={locale} path="/contact">
    <PageHead id="contact-title" label="6 / CONTACT" title={copy.contact.title} lead={copy.contact.description}>
        <ul className="ds-pins" aria-label={ko ? "연락 방법" : "Ways to reach SSC"}>
          <li>
            <span className="ds-pins__name">EMAIL</span>
            <a href={`mailto:${SSC_EMAIL}`}>{SSC_EMAIL}</a>
            <button type="button" onClick={copyEmail} aria-live="polite">{copied ? (ko ? "복사됨" : "Copied") : (ko ? "복사" : "Copy")}</button>
          </li>
          <li>
            <span className="ds-pins__name">INSTAGRAM</span>
            <a href="https://www.instagram.com/snu.ssc/" target="_blank" rel="noreferrer">@snu.ssc<span className="sr-only">{newTab}</span></a>
            <i aria-hidden="true">↗</i>
          </li>
        </ul>
    </PageHead>
    <section id="faq" className="ds-section faq-v3" aria-labelledby="faq-title"><div className="container faq-v3__grid">
      <div className="faq-v3__head">
        <p className="eyebrow">6.1 / FAQ</p>
        <h2 id="faq-title">{copy.faqSection.title}</h2>
        <p>{copy.faqSection.description}</p>
      </div>
      <ol className="faq-v3__list">
        {copy.faq.map((item, index) => {
          const open = faq === index;
          return <li key={item.question} className={open ? "is-open" : ""}>
            <h3><button type="button" onClick={() => setFaq(open ? null : index)} aria-expanded={open} aria-controls={`faq-a-${index}`}>
              <span className="faq-v3__n">6.1.{index + 1}</span><span>{item.question}</span><i aria-hidden="true" />
            </button></h3>
            <div className="faq-v3__a" id={`faq-a-${index}`} role="region" aria-hidden={!open}><div><p>{item.answer}</p></div></div>
          </li>;
        })}
      </ol>
    </div></section>
  </SectionPage>;
}
