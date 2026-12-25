import assert from "node:assert/strict";
import test from "node:test";
import { checkFile, compare, tally } from "../scripts/check-design.mjs";

const SHEET = "app/pages.css", STAGE = "app/chip.css";
const rules = (file, text) => checkFile(file, text).map((f) => f.rule);

test("token-based rules pass", () => {
  assert.deepEqual(rules(SHEET, `.a { color: var(--ink); font-size: var(--fs-sm); font-family: var(--font-label); border-radius: 0;
    box-shadow: none; background: linear-gradient(var(--ink), transparent); }
    @media (max-width: 900px) { .a { border-radius: 50%; } }`), []);
});

test("raw colours, old tokens, sizes, fonts and breakpoints are found, with their line", () => {
  assert.deepEqual(checkFile(SHEET, ".a {\n  color: #FF0000;\n}"), [{ rule: "raw-color", value: "#ff0000", line: 2 }]);
  assert.deepEqual(rules(SHEET, ".a{color:var(--blue);background:white;font-size:13px;font-family:Arial}"), ["old-token", "raw-color", "font-size", "font-family"]);
  assert.deepEqual(rules(SHEET, ".a { font: 500 10px/1.4 var(--font-mono), monospace; }"), ["font-size"]);
  assert.deepEqual(rules(SHEET, "@media (max-width: 720px) { .a { margin: 0; } }"), ["breakpoint"]);
  assert.deepEqual(rules(SHEET, "@media (width <= 720px) { .a { margin: 0; } }"), ["breakpoint"]);
});

test("shadow, blur, radius and loops are for the stage only", () => {
  const css = ".a { box-shadow: 0 0 9px var(--ink); filter: blur(4px); border-radius: 8px; animation: spin 2s infinite; }";
  assert.deepEqual(rules(SHEET, css), ["shadow", "blur", "radius", "loop"]);
  assert.deepEqual(rules(STAGE, css), []);
  assert.deepEqual(rules(SHEET, ".a { color: var(--chip-signal); }"), ["stage-token"]);
});

test("raw colours are allowed in token definitions, masks and Google's button", () => {
  assert.deepEqual(rules("app/design-system.css", ":root { --ink: #1b2d52; }"), []);
  assert.deepEqual(rules(SHEET, ":root { --mine: #1b2d52; }"), ["raw-color"]);
  assert.deepEqual(rules(SHEET, ".a { mask-image: linear-gradient(#000, transparent); }"), []);
  assert.deepEqual(rules("app/[locale]/server/portal.module.css", ".google { background: #fff; }"), []);
});

test("design-ok excuses one declaration and needs a reason", () => {
  assert.deepEqual(rules(SHEET, ".a { color: #fff; /* design-ok: print only */ background: #000; }"), ["raw-color"]);
  assert.deepEqual(rules(SHEET, ".a { color: #fff; /* design-ok */ }"), ["design-ok", "raw-color"]);
  assert.deepEqual(rules(SHEET, "/* design-ok: everything */\n.a { color: #fff; }"), ["design-ok", "raw-color"]);
});

test("comments and strings do not confuse the parser", () => {
  assert.deepEqual(rules(SHEET, `/* color: #fff; } */ .a::before { content: "; } #fff"; margin: 0; }`), []);
});

test("inline styles and Tailwind utilities in TSX are checked", () => {
  const file = "components/x.tsx";
  assert.deepEqual(rules(file, `<p className="sr-only" style={{ top: 4 }}>#1</p>`), []);
  assert.deepEqual(rules(file, `<p className="hover:shadow-md rounded-lg text-sm" style={{ fontSize: 13, color: "#fff" }} />`), ["raw-color", "font-size", "shadow", "radius", "font-size"]);
  assert.deepEqual(rules(file, `const c = "#fff"; // design-ok: canvas fill`), []);
});

test("only growth past the baseline counts", () => {
  const now = tally({ "a.css": [{ rule: "r", value: "1" }, { rule: "r", value: "1" }, { rule: "r", value: "2" }] });
  assert.deepEqual(now, { "a.css": { "r | 1": 2, "r | 2": 1 } });
  assert.deepEqual(compare(now, now), { grew: [], shrank: [] });
  const { grew, shrank } = compare(now, { "a.css": { "r | 1": 1, "r | 2": 1, "r | 3": 1 } });
  assert.deepEqual(grew.map((g) => g.key), ["r | 1"]);
  assert.deepEqual(shrank.map((s) => s.key), ["r | 3"]);
});
