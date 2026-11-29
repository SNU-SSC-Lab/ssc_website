// Schedule data (data/schedule.json, written by the SSC automation server) -> timeline layout and .ics.
// Dates are KST calendar days ("YYYY-MM-DD"); internally a day is an integer (days since 1970-01-01),
// so nothing here depends on the viewer's or the build machine's time zone.

const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

export function toDay(text) {
  if (!DATE.test(text)) throw new Error(`Invalid date: ${text}`);
  const [year, month, day] = text.split("-").map(Number);
  const value = Date.UTC(year, month - 1, day);
  if (new Date(value).getUTCDate() !== day) throw new Error(`Invalid date: ${text}`);
  return value / DAY_MS;
}

export function fromDay(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** Today's KST day for a given instant. */
export function kstToday(now = new Date()) {
  return Math.floor((now.getTime() + 9 * 3_600_000) / DAY_MS);
}

/** Throws on anything the page or the .ics cannot show; returns the data unchanged. */
export function validateSchedule(data) {
  if (!data || data.version !== 1) throw new Error("schedule.json: unsupported version");
  const lanes = new Set();
  for (const lane of data.lanes ?? []) {
    if (!lane.id || !lane.label?.ko) throw new Error("schedule.json: a lane needs id and label.ko");
    lanes.add(lane.id);
  }
  const ids = new Set();
  for (const item of data.items ?? []) {
    if (!item.id || ids.has(item.id)) throw new Error(`schedule.json: missing or repeated id ${item.id}`);
    ids.add(item.id);
    if (!lanes.has(item.lane)) throw new Error(`schedule.json: ${item.id} has unknown lane ${item.lane}`);
    if (!item.title?.ko) throw new Error(`schedule.json: ${item.id} needs title.ko`);
    const start = toDay(item.start);
    if (item.end != null && toDay(item.end) < start) throw new Error(`schedule.json: ${item.id} ends before it starts`);
    if (item.time != null && !TIME.test(item.time)) throw new Error(`schedule.json: ${item.id} has an invalid time`);
    if (item.url != null && !/^https:\/\//.test(item.url)) throw new Error(`schedule.json: ${item.id} url must be https`);
  }
  return data;
}

export function localized(text, locale) {
  if (text == null) return null;
  return text[locale] || text.ko;
}

/** First and last day (inclusive) of an item. */
export function span(item) {
  const start = toDay(item.start);
  return { start, end: item.end ? toDay(item.end) : start };
}

/** Whole months covering every item: [{ key: "2026-09", year, month, start, end }] (days inclusive). */
export function monthsCovering(items) {
  if (!items.length) return [];
  let first = Infinity;
  let last = -Infinity;
  for (const item of items) {
    const { start, end } = span(item);
    first = Math.min(first, start);
    last = Math.max(last, end);
  }
  const months = [];
  const cursor = new Date(first * DAY_MS);
  let year = cursor.getUTCFullYear();
  let month = cursor.getUTCMonth();
  for (;;) {
    const start = Date.UTC(year, month, 1) / DAY_MS;
    if (start > last) break;
    const end = Date.UTC(year, month + 1, 1) / DAY_MS - 1;
    months.push({ key: `${year}-${String(month + 1).padStart(2, "0")}`, year, month: month + 1, start, end });
    month += 1;
    if (month === 12) { month = 0; year += 1; }
  }
  return months;
}

/**
 * Places one lane's items on a vertical day axis: top/height in px from `origin`.
 * - A one-day item is drawn `minPx` tall. One-day items that would touch (e.g. a Friday and a
 *   Saturday seminar) are nudged down to sit under each other, full width; their labels keep the
 *   real date, and `nudged` tells how far (px) they moved.
 * - A range keeps its true position; anything it overlaps goes into a side-by-side column.
 * - `short` marks a range too short to show its title under the date (drawn as one line).
 */
/**
 * Day -> y for the whole board. Each day is `pxPerDay` tall, or as tall as the one-day boxes on it
 * (the next day starts below them, in every lane). Boxes, month lines and "today" all use it, so a
 * box never covers the days after it and the marks stay aligned however much the boxes grow.
 */
export function timelineScale(items, origin, last, pxPerDay, minPx, { heights = {}, gap = 2 } = {}) {
  const starts = new Map();
  const ends = new Map();   // ranges by the day after they end: their box must fit before that day starts
  for (const item of items) {
    const { start, end } = span(item);
    if (end === start) starts.set(start, [...(starts.get(start) ?? []), item]);
    else ends.set(end + 1, [...(ends.get(end + 1) ?? []), item]);
  }
  const ys = [];
  const laneBottom = {};
  let y = 0;
  for (let day = origin; day <= last + 1; day += 1) {
    // a short range whose text needs more room than its days stretches its last day, so the next item in its
    // lane starts below it instead of being squeezed beside it
    for (const range of ends.get(day) ?? []) {
      const from = span(range).start;
      if (from >= origin) y = Math.max(y, ys[from - origin] + Math.max(minPx, heights[range.id] ?? 0) + gap);
    }
    const top = y;
    ys.push(top);
    let next = top + pxPerDay;
    for (const item of starts.get(day) ?? []) {  // several on one day in one lane stack under each other
      const at = Math.max(top, (laneBottom[item.lane] ?? -Infinity) + gap);
      laneBottom[item.lane] = at + Math.max(minPx, heights[item.id] ?? 0);
      next = Math.max(next, laneBottom[item.lane] + gap);  // the next day starts below this day's boxes
    }
    y = next;
  }
  return (day) => ys[Math.min(Math.max(day - origin, 0), ys.length - 1)];
}

/**
 * @param {{ gap?: number, twoLinePx?: number, heights?: Record<string, number>, scale?: (day: number) => number }} [options]
 */
export function layoutLane(items, origin, pxPerDay, minPx, options = {}) {
  const { gap = 2, twoLinePx = 46, heights = {}, scale } = options;
  // `heights`: the height each item's content needs (measured in the browser), so nothing is cut off.
  // `scale`: day -> y (timelineScale); without it, a plain `pxPerDay` per day.
  const y = scale ?? ((day) => (day - origin) * pxPerDay);
  const boxes = items.map((item) => {
    const { start, end } = span(item);
    const top = y(start);
    const range = end > start;
    const needed = heights[item.id] ?? 0;
    const height = Math.max(range ? y(end + 1) - top : 0, minPx, needed);
    return { item, top, height, range, nudged: 0, short: range && height < twoLinePx };
  });
  let bottom = -Infinity;
  for (const box of boxes.filter((b) => !b.range).sort((a, b) => a.top - b.top)) {
    const top = Math.max(box.top, bottom + gap);
    box.nudged = top - box.top;
    box.top = top;
    bottom = top + box.height;
  }
  boxes.sort((a, b) => a.top - b.top || b.height - a.height);
  const placed = [];
  let group = [];
  let groupBottom = -Infinity;
  const closeGroup = () => {
    const cols = Math.max(1, ...group.map((box) => box.col + 1));
    for (const box of group) placed.push({ ...box, cols });
    group = [];
  };
  for (const box of boxes) {
    if (box.top >= groupBottom && group.length) closeGroup();
    const taken = new Set(group.filter((other) => other.top + other.height > box.top).map((other) => other.col));
    let col = 0;
    while (taken.has(col)) col += 1;
    group.push({ ...box, col });
    groupBottom = Math.max(groupBottom, box.top + box.height);
  }
  if (group.length) closeGroup();
  return placed;
}

/** "9. 22." or "9. 22. — 1. 30." (Korean style, used for both locales on the timeline). */
export function formatRange(item) {
  const label = (text) => {
    const [, month, day] = text.split("-").map(Number);
    return `${month}. ${day}.`;
  };
  return item.end && item.end !== item.start ? `${label(item.start)} — ${label(item.end)}` : label(item.start);
}

function escapeText(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC 5545 line folding: at most 75 octets per line, continuation lines start with a space. */
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const width = new TextEncoder().encode(char).length;
    if (size + width > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += width;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function stamp(iso) {
  return iso.replace(/[-:]/g, "").replace(/\.\d+/, "");
}

/** The whole schedule as an iCalendar feed (all-day events, or KST times when an item has one). */
export function toIcs(data, { locale = "ko", host = "snu-ssc" } = {}) {
  const lanes = Object.fromEntries((data.lanes ?? []).map((lane) => [lane.id, localized(lane.label, locale)]));
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SNU SemiCon//Schedule//KO", "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH", `X-WR-CALNAME:${escapeText(locale === "ko" ? "SNU SemiCon 일정" : "SNU SemiCon Schedule")}`,
    "X-WR-TIMEZONE:Asia/Seoul",
  ];
  const dtstamp = stamp(new Date(data.generated_at ?? Date.now()).toISOString());
  for (const item of data.items ?? []) {
    const { start, end } = span(item);
    lines.push("BEGIN:VEVENT", `UID:${item.id}@${host}`, `DTSTAMP:${dtstamp}`);
    if (item.time) {
      const at = `${fromDay(start).replace(/-/g, "")}T${item.time.replace(":", "")}00`;
      lines.push(`DTSTART;TZID=Asia/Seoul:${at}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${fromDay(start).replace(/-/g, "")}`,
        `DTEND;VALUE=DATE:${fromDay(end + 1).replace(/-/g, "")}`);
    }
    lines.push(`SUMMARY:${escapeText(localized(item.title, locale))}`);
    if (lanes[item.lane]) lines.push(`CATEGORIES:${escapeText(lanes[item.lane])}`);
    if (item.location) lines.push(`LOCATION:${escapeText(localized(item.location, locale))}`);
    if (item.url) lines.push(`URL:${item.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** The next `count` items that have not ended by `today` (a KST day), soonest first. */
export function upcoming(items, today, count = 3) {
  return items
    .filter((item) => span(item).end >= today)
    .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
    .slice(0, count);
}
