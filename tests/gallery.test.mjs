import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  categoryLabel, coverOf, eventDate, findEvent, generationLabel, sortEvents, validateGallery,
} from "../lib/gallery.mjs";

const photo = (id, more = {}) => ({
  id, src: `/gallery/abc123def456/${id}.webp`, thumb: `/gallery/abc123def456/${id}-thumb.webp`,
  width: 1600, height: 1067, caption: null, alt: { ko: `사진 ${id}` }, ...more,
});
const event = (id, start, more = {}) => ({
  id, slug: `${start}-${id}`, title: { ko: `행사 ${id}` }, description: null, start, end: null,
  category: "kickoff", generation: 2, credit: null, cover: null, photos: [photo("p_000001")], ...more,
});
const data = (events) => ({ version: 1, events });

test("the shipped gallery file is valid", () => {
  validateGallery(JSON.parse(readFileSync(new URL("../data/gallery.json", import.meta.url), "utf8")));
});

test("a well-formed file passes unchanged", () => {
  const file = data([event("aaaaaa111111", "2026-11-06", { end: "2026-11-07", cover: "p_000002",
    photos: [photo("p_000001"), photo("p_000002", { caption: { ko: "1조", en: "Team 1" } })] })]);
  assert.equal(validateGallery(file), file);
});

test("validation rejects what the pages cannot show", () => {
  assert.throws(() => validateGallery({ version: 2, events: [] }), /unsupported version/);
  assert.throws(() => validateGallery({ version: 1 }), /events must be a list/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06"), event("aaaaaa111111", "2026-11-07")])),
    /repeated id/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", { slug: "Bad Slug" })])), /slug/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", { end: "2026-11-01" })])),
    /ends before/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", { category: "party" })])),
    /unknown category/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", { photos: [] })])),
    /at least one photo/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", { cover: "p_999999" })])),
    /cover is not one of its photos/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", { title: { en: "x" } })])),
    /title\.ko/);
});

test("photo sources stay in our folder or on https", () => {
  const withSrc = (src) => data([event("aaaaaa111111", "2026-11-06", { photos: [photo("p_000001", { src })] })]);
  for (const bad of ["/images/brand/logo.png", "/gallery/../secret.webp", "http://example.com/a.webp",
    "javascript:alert(1)", "https://prod-files-secure x.webp", ""]) {
    assert.throws(() => validateGallery(withSrc(bad)), /invalid src/, bad);
  }
  validateGallery(withSrc("https://images.example.com/ssc/a.webp"));
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", {
    photos: [photo("p_000001", { width: 0 })] })])), /positive width/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", {
    photos: [photo("p_000001"), photo("p_000001")] })])), /repeats photo/);
  assert.throws(() => validateGallery(data([event("aaaaaa111111", "2026-11-06", {
    photos: [photo("p_000001", { alt: {} })] })])), /alt\.ko/);
});

test("events are newest first, with a stable order on ties", () => {
  const events = [event("aaaaaa000001", "2026-09-01", { title: { ko: "나" } }),
    event("aaaaaa000002", "2026-11-06"), event("aaaaaa000003", "2026-09-01", { title: { ko: "가" } })];
  assert.deepEqual(sortEvents(events).map((e) => e.id), ["aaaaaa000002", "aaaaaa000003", "aaaaaa000001"]);
  assert.equal(events[0].id, "aaaaaa000001", "the input list is not reordered");
});

test("cover falls back to the first photo; lookup by slug", () => {
  const first = event("aaaaaa111111", "2026-11-06", { photos: [photo("p_000001"), photo("p_000002")] });
  assert.equal(coverOf(first).id, "p_000001");
  assert.equal(coverOf({ ...first, cover: "p_000002" }).id, "p_000002");
  assert.equal(findEvent([first], first.slug), first);
  assert.equal(findEvent([first], "missing"), null);
});

test("labels in both languages", () => {
  assert.equal(categoryLabel("research", "ko"), "연구 세션");
  assert.equal(categoryLabel("research", "en"), "RESEARCH SESSION");
  assert.equal(generationLabel(2, "ko"), "2기");
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21].map((n) => generationLabel(n, "en")),
    ["1st Gen.", "2nd Gen.", "3rd Gen.", "4th Gen.", "11th Gen.", "12th Gen.", "13th Gen.", "21st Gen."]);
  assert.equal(generationLabel(null, "en"), null);
  assert.equal(eventDate(event("aaaaaa111111", "2026-11-06", { end: "2026-11-07" })), "2026. 11. 6. — 11. 7.");
  assert.equal(eventDate(event("aaaaaa111111", "2026-11-06")), "2026. 11. 6.");
});
