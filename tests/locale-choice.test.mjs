import assert from "node:assert/strict";
import { test } from "node:test";
import { pickLocale } from "../lib/locale-choice.mjs";

test("a remembered choice wins over the browser", () => {
  assert.equal(pickLocale("en", "ko-KR,ko;q=0.9"), "en");
  assert.equal(pickLocale("ko", "en-US,en;q=0.9"), "ko");
  assert.equal(pickLocale("fr", "ko-KR"), "ko");                      // unknown cookie value: ignored
});

test("the browser language decides by q-value", () => {
  assert.equal(pickLocale(undefined, "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7"), "ko");
  assert.equal(pickLocale(undefined, "en-US,en;q=0.9,ko;q=0.8"), "en");
  assert.equal(pickLocale(undefined, "ja;q=1,en;q=0.5,ko;q=0.8"), "ko");   // ko preferred over en
  assert.equal(pickLocale(undefined, "ko;q=0,en"), "en");                 // q=0 means "not this"
});

test("neither language, or no header: English", () => {
  assert.equal(pickLocale(undefined, "ja-JP,ja;q=0.9"), "en");
  assert.equal(pickLocale(undefined, null), "en");
  assert.equal(pickLocale(undefined, ""), "en");
});
