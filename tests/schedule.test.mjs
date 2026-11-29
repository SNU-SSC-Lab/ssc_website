import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  formatRange, fromDay, kstToday, layoutLane, monthsCovering, timelineScale, toDay, toIcs, upcoming, validateSchedule,
} from "../lib/schedule.mjs";

const data = (items, extra = {}) => ({
  version: 1,
  generated_at: "2026-11-17T00:00:00Z",
  lanes: [{ id: "events", label: { ko: "모집·행사", en: "Events" } }],
  items,
  ...extra,
});
const item = (id, start, end = null, more = {}) => ({ id, lane: "events", title: { ko: `일정 ${id}` }, start, end, ...more });

test("days are calendar days, independent of time zones", () => {
  assert.equal(fromDay(toDay("2026-11-17")), "2026-11-17");
  assert.equal(toDay("2026-03-01") - toDay("2026-02-28"), 1);
  assert.throws(() => toDay("2026-02-30"));
  // 2026-11-17 15:30 UTC is already 11/18 in Korea.
  assert.equal(fromDay(kstToday(new Date("2026-11-17T15:30:00Z"))), "2026-11-18");
});

test("the shipped schedule file is valid", () => {
  validateSchedule(JSON.parse(readFileSync(new URL("../data/schedule.json", import.meta.url), "utf8")));
});

test("validation rejects what the page cannot show", () => {
  assert.throws(() => validateSchedule(data([item("a", "2026-09-10", "2026-09-01")])), /ends before/);
  assert.throws(() => validateSchedule(data([item("a", "2026-09-10"), item("a", "2026-09-11")])), /repeated/);
  assert.throws(() => validateSchedule(data([{ ...item("a", "2026-09-10"), lane: "x" }])), /unknown lane/);
  assert.throws(() => validateSchedule(data([item("a", "2026-09-10", null, { url: "http://x" })])), /https/);
  assert.throws(() => validateSchedule({ ...data([]), version: 2 }), /version/);
});

test("months cover every item from the first to the last month", () => {
  const months = monthsCovering([item("a", "2026-09-22", "2027-01-30"), item("b", "2026-08-24")]);
  assert.deepEqual(months.map((m) => m.key), ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"]);
  assert.equal(fromDay(months[0].start), "2026-08-01");
  assert.equal(fromDay(months.at(-1).end), "2027-01-31");
});

test("overlapping boxes in a lane sit side by side, others take the full width", () => {
  const origin = toDay("2026-09-01");
  const placed = layoutLane([
    item("long", "2026-09-01", "2026-09-30"),
    item("same-day", "2026-09-10"),
    item("alone", "2026-10-20"),
  ], origin, 6, 30);
  const by = Object.fromEntries(placed.map((box) => [box.item.id, box]));
  assert.equal(by.long.top, 0);
  assert.equal(by.long.height, 180);
  assert.deepEqual([by.long.col, by["same-day"].col, by.long.cols, by["same-day"].cols], [0, 1, 2, 2]); // a range keeps its place
  assert.deepEqual([by.alone.col, by.alone.cols], [0, 1]);
});

test("one-day items next to each other stack full width instead of splitting the lane", () => {
  const placed = layoutLane([item("a", "2026-09-10"), item("b", "2026-09-11")], toDay("2026-09-01"), 6, 30);
  const [a, b] = placed;
  assert.deepEqual([a.cols, b.cols], [1, 1]);
  assert.equal(a.top, 54);
  assert.equal(b.top, a.top + a.height + 2); // nudged under a, not over it
  assert.equal(b.nudged, b.top - 60);
});

test("a box grows to the height its content needs, and the next one moves below it", () => {
  const heights = { a: 80, long: 10 };
  const placed = layoutLane([item("a", "2026-09-10"), item("b", "2026-09-11"), item("long", "2026-10-01", "2026-10-30")],
    toDay("2026-09-01"), 6, 30, { heights });
  const by = Object.fromEntries(placed.map((box) => [box.item.id, box]));
  assert.equal(by.a.height, 80);                       // grown to fit
  assert.equal(by.b.top, by.a.top + 80 + 2);           // pushed under it
  assert.equal(by.long.height, 180);                   // a range is never shorter than its days
});

test("the timeline stretches where boxes need room, so later days stay in order", () => {
  const origin = toDay("2026-11-01");
  const a = { ...item("a", "2026-11-13"), lane: "seminar" };
  const b = { ...item("b", "2026-11-14"), lane: "seminar" };
  const scale = timelineScale([a, b], origin, toDay("2026-11-30"), 7, 34, { heights: { a: 60, b: 60 } });
  assert.equal(scale(toDay("2026-11-13")), 12 * 7);                   // untouched before the first box
  assert.equal(scale(toDay("2026-11-14")), 12 * 7 + 60 + 2);          // pushed under 11/13's box
  assert.ok(scale(toDay("2026-11-18")) > scale(toDay("2026-11-14")) + 60);  // "today" comes after 11/14's box
  assert.equal(scale(toDay("2026-11-18")) - scale(toDay("2026-11-17")), 7); // quiet days keep their size
  const [box] = layoutLane([b], origin, 7, 34, { heights: { b: 60 }, scale });
  assert.equal(box.top, scale(toDay("2026-11-14")));                 // the box sits on its own day
});

test("a short range with long text pushes the next days down instead of sharing its column", () => {
  const origin = toDay("2027-01-01");
  const video = { ...item("video", "2027-01-08", "2027-01-12"), lane: "external" };
  const finals = { ...item("finals", "2027-01-13", "2027-01-15"), lane: "external" };
  const heights = { video: 90, finals: 90 };
  const scale = timelineScale([video, finals], origin, toDay("2027-01-31"), 6, 30, { heights });
  assert.ok(scale(toDay("2027-01-13")) >= scale(toDay("2027-01-08")) + 90);   // 1/13 starts below 1/8's box
  const boxes = layoutLane([video, finals], origin, 6, 30, { heights, scale });
  assert.deepEqual(boxes.map((b) => b.cols), [1, 1]);                         // one column: no squeeze
});

test("a short range is drawn on one line", () => {
  const [exam] = layoutLane([item("exam", "2026-10-19", "2026-10-24")], toDay("2026-10-01"), 6, 30);
  assert.deepEqual([exam.height, exam.short], [36, true]);
  const [long] = layoutLane([item("long", "2026-10-01", "2026-10-30")], toDay("2026-10-01"), 6, 30);
  assert.equal(long.short, false);
});

test("ranges read like the timeline labels", () => {
  assert.equal(formatRange(item("a", "2026-09-22", "2027-01-30")), "9. 22. — 1. 30.");
  assert.equal(formatRange(item("a", "2026-09-22")), "9. 22.");
});

test("the iCalendar feed has all-day and timed events, escaped and folded", () => {
  const ics = toIcs(data([
    item("r", "2026-09-01", "2026-09-18", { title: { ko: "신입 모집, 2기; 안내" } }),
    item("s", "2026-11-20", null, { time: "19:00", location: { ko: "301동 118호" } }),
    item("long", "2026-12-01", null, { title: { ko: "아주 긴 제목 ".repeat(12) } }),
  ]));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20260901\r\nDTEND;VALUE=DATE:20260919\r\n/); // end is exclusive
  assert.match(ics, /SUMMARY:신입 모집\\, 2기\\; 안내/);
  assert.match(ics, /DTSTART;TZID=Asia\/Seoul:20261120T190000/);
  assert.match(ics, /LOCATION:301동 118호/);
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.equal(ics.split("BEGIN:VEVENT").length - 1, 3);
});

test("upcoming lists what has not ended yet, soonest first", () => {
  const items = [item("past", "2026-11-01"), item("running", "2026-11-10", "2026-11-30"), item("next", "2026-11-20"),
    item("later", "2026-12-01"), item("last", "2026-12-24")];
  assert.deepEqual(upcoming(items, toDay("2026-11-17")).map((i) => i.id), ["running", "next", "later"]);
  assert.deepEqual(upcoming(items, toDay("2027-01-01")), []);
});
