"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { Locale } from "@/lib/site-data";
import scheduleData from "@/data/schedule.json";
import { formatRange, kstToday, localized, upcoming } from "@/lib/schedule.mjs";

const noSubscription = () => () => {};
const copy = {
  ko: { kicker: "UPCOMING", title: "다가오는 일정", all: "전체 일정 →", sample: "예시" },
  en: { kicker: "UPCOMING", title: "Upcoming", all: "Full schedule →", sample: "Example" },
} as const;

/** The next three public events on the home page; rendered in the browser, where "today" is known. */
export function UpcomingSchedule({ locale }: { locale: Locale }) {
  const today = useSyncExternalStore(noSubscription, () => kstToday(), () => null);
  if (today === null) return null;
  const items = upcoming(scheduleData.items, today, 3) as typeof scheduleData.items;
  if (!items.length) return null;
  const lanes = Object.fromEntries(scheduleData.lanes.map((lane) => [lane.id, localized(lane.label, locale)]));
  const text = copy[locale];
  return <section className="upcoming-strip" aria-labelledby="upcoming-title">
    <div className="container upcoming-strip__inner">
      <div className="upcoming-strip__head">
        <p className="kicker">{text.kicker}{scheduleData.sample ? ` · ${text.sample}` : ""}</p>
        <h2 id="upcoming-title">{text.title}</h2>
        <Link href={`/${locale}/schedule`}>{text.all}</Link>
      </div>
      <ol>{items.map((item) => <li key={item.id}>
        <time>{formatRange(item)}{item.time ? ` · ${item.time}` : ""}</time>
        <strong>{localized(item.title, locale)}</strong>
        <span className={`lane-dot lane-dot--${item.lane}`}>{lanes[item.lane]}</span>
      </li>)}</ol>
    </div>
  </section>;
}
