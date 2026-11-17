"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { SectionPage } from "@/components/section-pages";
import type { Locale } from "@/lib/site-data";
import scheduleData from "@/data/schedule.json";
import {
  formatRange, kstToday, layoutLane, localized, monthsCovering, span, validateSchedule,
} from "@/lib/schedule.mjs";

type Text = { ko: string; en?: string };
type ScheduleItem = {
  id: string; lane: string; title: Text; start: string; end: string | null; time: string | null;
  location: Text | null; program: string | null; url: string | null;
};
type Lane = { id: string; label: Text };
type Schedule = { version: number; generated_at: string; sample?: boolean; lanes: Lane[]; items: ScheduleItem[] };

const schedule = validateSchedule(scheduleData) as Schedule; // a bad file fails the build, not the visitor
const PX_PER_DAY = 7;
const noSubscription = () => () => {};
const MIN_PX = 34;

const copy = {
  ko: {
    kicker: "03 / SCHEDULE", title: "SSC의 한 학기를\n한눈에", lead: "세미나·성과공유·행사·대회 일정을 한눈에 확인하세요.",
    subscribe: "캘린더 구독 (.ics)", subscribeHint: "이 주소를 휴대폰이나 구글 캘린더에 추가하면 일정이 자동으로 갱신됩니다.",
    copied: "주소를 복사했습니다", today: "오늘", empty: "아직 공개된 일정이 없습니다.",
    sample: "지금 보이는 일정은 예시입니다. SSC Notion과 연결되면 실제 일정으로 바뀝니다.",
    month: (month: number) => `${month}월`, program: "프로그램 보기",
  },
  en: {
    kicker: "03 / SCHEDULE", title: "A semester of SSC,\nat a glance.", lead: "Seminars, progress reviews, events and competitions at a glance.",
    subscribe: "Subscribe (.ics)", subscribeHint: "Add this address to your phone or Google Calendar to keep the schedule up to date.",
    copied: "Address copied", today: "Today", empty: "No public events yet.",
    sample: "These events are examples. Real events appear once the page is connected to SSC's Notion.",
    month: (month: number) => new Date(Date.UTC(2026, month - 1, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" }),
    program: "View program",
  },
} as const;

function ItemBody({ item, locale }: { item: ScheduleItem; locale: Locale }) {
  return <>
    <time>{formatRange(item)}{item.time ? ` · ${item.time}` : ""}</time>
    <strong>{localized(item.title, locale)}</strong>
    {item.location && <small>{localized(item.location, locale)}</small>}
  </>;
}

function ItemLink({ item, locale, className, style }: { item: ScheduleItem; locale: Locale; className: string; style?: CSSProperties }) {
  const body = <ItemBody item={item} locale={locale} />;
  const title = `${formatRange(item)} ${localized(item.title, locale)}`;
  if (item.url) return <a className={className} style={style} href={item.url} target="_blank" rel="noreferrer" title={title}>{body}</a>;
  if (item.program) return <Link className={className} style={style} href={`/${locale}/programs/${item.program}`} title={title}>{body}</Link>;
  return <article className={className} style={style} title={title}>{body}</article>;
}

export function SchedulePage({ locale }: { locale: Locale }) {
  const text = copy[locale];
  // The visitor's "today" (KST), not the build's; nothing on the server, so the static HTML stays the same.
  const today = useSyncExternalStore(noSubscription, () => kstToday(), () => null);
  const [copied, setCopied] = useState(false);

  const months = useMemo(() => monthsCovering(schedule.items), []);
  const origin = months[0]?.start ?? 0;
  const height = months.length ? (months.at(-1)!.end - origin + 1) * PX_PER_DAY : 0;
  const lanes = useMemo(() => schedule.lanes.map((lane) => ({
    lane,
    boxes: layoutLane(schedule.items.filter((item) => item.lane === lane.id), origin, PX_PER_DAY, MIN_PX),
  })), [origin]);
  const byMonth = useMemo(() => months.map((month) => ({
    month,
    items: schedule.items
      .filter((item) => { const { start, end } = span(item); return start <= month.end && end >= month.start && start >= month.start; })
      .sort((a, b) => a.start.localeCompare(b.start)),
  })).filter((group) => group.items.length), [months]);
  const laneLabel = Object.fromEntries(schedule.lanes.map((lane) => [lane.id, localized(lane.label, locale)]));
  const showToday = today !== null && months.length > 0 && today >= origin && today <= months.at(-1)!.end;

  const subscribe = async () => {
    const url = `${window.location.origin}/schedule.ics`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.location.href = url;
    }
  };

  return <SectionPage locale={locale} path="/schedule"><section id="schedule" className="section-v2 schedule-v2">
    <div className="container section-intro" data-reveal>
      <div><p className="kicker">{text.kicker}</p><h1>{text.title}</h1></div>
      <div className="schedule-intro">
        <p>{text.lead}</p>
        <div className="schedule-subscribe">
          <button type="button" className="cta schedule-cta" onClick={subscribe}>{copied ? text.copied : text.subscribe} <span>↗</span></button>
          <a href="/schedule.ics" className="schedule-subscribe__file">.ics</a>
          <small>{text.subscribeHint}</small>
        </div>
      </div>
    </div>
    <div className="container">
      {schedule.sample && <p className="schedule-sample" role="note">{text.sample}</p>}
      {!months.length && <p className="empty-state">{text.empty}</p>}
      {months.length > 0 && <div className="schedule-board" data-reveal style={{ "--lanes": schedule.lanes.length } as CSSProperties}>
        <div className="schedule-board__head" aria-hidden="true">
          <span />
          {schedule.lanes.map((lane) => <span key={lane.id} className={`lane-dot lane-dot--${lane.id}`}>{localized(lane.label, locale)}</span>)}
        </div>
        <div className="schedule-board__body" style={{ height }}>
          {months.map((month) => <div key={month.key} className="schedule-month"
            style={{ top: (month.start - origin) * PX_PER_DAY, height: (month.end - month.start + 1) * PX_PER_DAY }}>
            <small>{String(month.month).padStart(2, "0")}</small><strong>{text.month(month.month)}</strong>
          </div>)}
          <span className="schedule-board__axis" />
          {lanes.map(({ lane, boxes }) => <div key={lane.id} className={`schedule-lane schedule-lane--${lane.id}`} aria-label={localized(lane.label, locale)}>
            {boxes.map((box) => {
              return <ItemLink key={box.item.id} item={box.item} locale={locale}
                className={`schedule-item schedule-item--${lane.id}${box.range ? " is-range" : ""}${box.short ? " is-short" : ""}`}
                style={{ top: box.top, height: box.height, left: `calc(${(box.col / box.cols) * 100}% + 3px)`, width: `calc(${100 / box.cols}% - 6px)` }} />;
            })}
          </div>)}
          {showToday && <div className="schedule-today" style={{ top: (today! - origin) * PX_PER_DAY }}><span>{text.today}</span></div>}
        </div>
      </div>}
      <ol className="schedule-list" data-reveal>
        {byMonth.map(({ month, items }) => <li key={month.key}>
          <h2>{month.year}. {text.month(month.month)}</h2>
          <ul>{items.map((item) => <li key={item.id}>
            <span className={`lane-dot lane-dot--${item.lane}`}>{laneLabel[item.lane]}</span>
            <ItemLink item={item} locale={locale} className="schedule-list__item" />
          </li>)}</ul>
        </li>)}
      </ol>
    </div>
  </section></SectionPage>;
}
