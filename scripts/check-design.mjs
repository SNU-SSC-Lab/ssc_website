// Design system check: finds values in app/ and components/ that step outside docs/design/DESIGN_SYSTEM.md.
//   npm run check:design                  fail on anything new compared with scripts/design-baseline.json
//   npm run check:design -- --update      after fixing old ones: lower the baseline (never raises it)
//   npm run check:design -- --accept-new  also record new ones (moved code, or an agreed exception; reviewers see the diff)
// One justified exception: put `/* design-ok: reason */` right after the declaration (CSS) or on the line (TSX).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOKEN_FILES = ["app/design-system.css", "app/chip.css"];            // custom properties here may hold raw colours
const isStage = (file) => file === "app/chip.css" || file.startsWith("components/chip/");
// Google's own branding rules decide how its sign-in button looks
const EXEMPT = [
  { file: "app/[locale]/server/portal.module.css", selector: /\.google\b/ },
  { file: "components/google-mark.tsx" },
];
const MAX = [1000, 900, 560], MIN = [1001, 901, 561];                      // the three breakpoints
const STAGE_MAX = [...MAX, 899], STAGE_MIN = [...MIN, 900];                // the stage switches at 900 (chip-stage.tsx)

const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*(?!var\()[^)]*\)/gi;
const NAMED_COLOR = /(?<![\w-])(?:white|black|red|orange|yellow|green|blue|cyan|purple|violet|pink|gray|grey|navy|gold)(?![\w-])/gi;
const COLOR_PROP = /^(?:color|background(?:-color|-image)?|border(?:-.*)?|outline(?:-color)?|fill|stroke|box-shadow|text-decoration(?:-color)?|caret-color|accent-color)$/;
const LENGTH = /(?:clamp|min|max|calc)\(.*\)|(?<![\w.-])\d*\.?\d+(?:px|rem|em|vw|vh|pt|%)/i;
const norm = (s) => s.replace(/\s+/g, " ").replace(/\s*,\s*/g, ",").trim().toLowerCase();

/** CSS text → declarations and at-rules, each with its line, selector and `design-ok` reason (undefined: no mark). */
export function parseCss(text) {
  const out = [], stack = [];
  let buf = "", start = 0, line = 1, depth = 0, last = null, mark;
  const add = (ch) => { if (!buf.trim() && ch.trim()) start = line; buf += ch; };
  const finish = () => {
    const raw = buf.trim(), at = raw.indexOf(":");
    if (raw && at > 0 && !raw.startsWith("@")) {
      last = { type: "decl", prop: raw.slice(0, at).trim().toLowerCase(), value: raw.slice(at + 1).trim(), line: start, end: line, selector: stack.join(" "), ok: mark };
      out.push(last);
    }
    buf = ""; mark = undefined;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "/" && text[i + 1] === "*") {
      const close = text.indexOf("*/", i + 2), end = close < 0 ? text.length : close;
      const comment = text.slice(i + 2, end), found = /^\s*design-ok\b:?\s*([\s\S]*)$/.exec(comment);
      if (found) {
        const reason = found[1].trim();
        if (buf.trim()) mark = reason;
        else if (last && last.end === line) last.ok = reason;
        else out.push({ type: "stray", line });
      }
      line += comment.split("\n").length - 1;
      i = end + 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== ch) j += text[j] === "\\" ? 2 : 1;
      for (const c of text.slice(i, j + 1)) add(c);
      i = j;
      continue;
    }
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (!depth && ch === "{") {
      const prelude = buf.trim();
      if (prelude.startsWith("@")) out.push({ type: "at", value: prelude, line: start, ok: mark });
      stack.push(prelude); buf = ""; mark = undefined; last = null;
    } else if (!depth && ch === "}") { finish(); stack.pop(); }
    else if (!depth && ch === ";") finish();
    else add(ch);
    if (ch === "\n") line++;
  }
  finish();
  return out;
}

function checkCss(file, text) {
  const stage = isStage(file), found = [];
  for (const node of parseCss(text)) {
    if (node.type === "stray") { found.push({ rule: "design-ok", value: "not attached to a declaration", line: node.line }); continue; }
    if (node.ok !== undefined) {
      if (!node.ok) found.push({ rule: "design-ok", value: "no reason given", line: node.line });
      else continue;
    }
    const hit = (rule, value) => found.push({ rule, value: norm(value), line: node.line });
    if (node.type === "at") {
      if (!/^@media/i.test(node.value)) continue;
      for (const [all, side, px] of node.value.matchAll(/(min|max)-width\s*:\s*([\d.]+)px/gi)) {
        const allowed = side.toLowerCase() === "max" ? (stage ? STAGE_MAX : MAX) : (stage ? STAGE_MIN : MIN);
        if (!allowed.includes(Number(px))) hit("breakpoint", all);
      }
      for (const [all] of node.value.matchAll(/(?<!-)width\s*[<>]=?\s*[\d.]+px|[\d.]+px\s*[<>]=?\s*width/gi)) hit("breakpoint", all);
      continue;
    }
    if (EXEMPT.some((e) => e.file === file && e.selector?.test(node.selector))) continue;
    const { prop, value } = node, custom = prop.startsWith("--");

    if (!(custom && TOKEN_FILES.includes(file)) && !/mask/.test(prop)) {
      const plain = value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'/gi, "");
      for (const [color] of plain.matchAll(RAW_COLOR)) hit("raw-color", color);
      if (COLOR_PROP.test(prop)) for (const [color] of plain.matchAll(NAMED_COLOR)) hit("raw-color", color);
    }
    for (const [name] of value.matchAll(/var\(\s*--(?:blue|cyan|nav)\b/g)) hit("old-token", name.replace(/var\(\s*/, ""));
    if (!stage) for (const [name] of value.matchAll(/--(?:chip-signal|lp-[\w-]+|font-slogan|font-tech)\b/g)) hit("stage-token", name);

    if (prop === "font-size" && !/^(?:var\(--fs-[\w-]+\)|inherit)$/.test(value)) hit("font-size", value);
    if (prop === "font") {
      const size = LENGTH.exec(value.split(/\/|,/)[0]) ?? LENGTH.exec(value);
      if (size) hit("font-size", size[0]);
      if (!/^inherit$|var\(--font-/.test(value)) hit("font-family", value);
    }
    if (prop === "font-family" && !/^(?:inherit|var\(--font-)/.test(value)) hit("font-family", value);

    if (stage) continue;
    if (prop === "box-shadow" && !/^none\b/.test(value)) hit("shadow", value);
    if (/drop-shadow\(/.test(value)) hit("shadow", value);
    if (/(?<!-)blur\(/.test(value)) hit("blur", value);
    if (/^border(-\w+)*-radius$/.test(prop) && !/^(?:0(?:px)?|50%|inherit)$/.test(value.replace(/\s*!important/, ""))) hit("radius", value);
    if (/^animation(-iteration-count)?$/.test(prop) && /\binfinite\b/.test(value)) hit("loop", value);
  }
  return found;
}

function checkScript(file, text) {
  if (EXEMPT.some((e) => e.file === file && !e.selector)) return [];
  const stage = isStage(file), found = [];
  // blank out block comments but keep the line count and any design-ok mark
  const lines = text.replace(/\/\*[\s\S]*?\*\//g, (c) => (/design-ok/.test(c) ? c : c.replace(/[^\n]/g, " "))).split("\n");
  lines.forEach((raw, i) => {
    const mark = /design-ok\b:?\s*(.*?)\s*(?:\*\/|$)/.exec(raw);
    const hit = (rule, value) => found.push({ rule, value: norm(value), line: i + 1 });
    if (mark && mark[1]) return;
    if (mark) hit("design-ok", "no reason given");
    const code = raw.replace(/(^|\s)\/\/.*$/, "$1");
    for (const [, color] of code.matchAll(/["'`[](#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8}))["'`\]]/gi)) hit("raw-color", color);
    for (const [color] of code.matchAll(/\b(?:rgba?|hsla?)\(\s*\d[^)]*\)/gi)) hit("raw-color", color);
    for (const [all] of code.matchAll(/\bfontSize:\s*(?:\d[\d.]*|["'`](?!var\(--fs-)[^"'`]*["'`])/g)) hit("font-size", all);
    for (const [all] of code.matchAll(/\bfontFamily:\s*["'`](?!var\(--font-)[^"'`]*["'`]/g)) hit("font-family", all);
    if (/["']next\/font\//.test(code)) hit("font-family", "next/font outside lib/fonts.ts");
    if (stage) return;
    for (const [all] of code.matchAll(/\bboxShadow:\s*["'`][^"'`]*["'`]/g)) hit("shadow", all);
    for (const [all] of code.matchAll(/\bborderRadius:\s*(?:[1-9][\d.]*|["'`](?!0["'`]|50%)[^"'`]*["'`])/g)) hit("radius", all);
    // Tailwind utilities that bypass the tokens
    for (const [, list] of code.matchAll(/className=\{?["'`]([^"'`]*)/g)) for (const name of list.split(/\s+/)) {
      const util = name.split(":").pop();
      if (/^(?:drop-)?shadow(?:-(?!none)|$)/.test(util)) hit("shadow", util);
      else if (/^rounded(?:-(?!none|full)|$)/.test(util)) hit("radius", util);
      else if (/^(?:backdrop-)?blur(?:-|$)/.test(util)) hit("blur", util);
      else if (/^text-(?:xs|sm|base|lg|xl|\dxl|\[[\d.])/.test(util)) hit("font-size", util);
    }
  });
  return found;
}

export const checkFile = (file, text) => (file.endsWith(".css") ? checkCss(file, text) : checkScript(file, text));

/** findings by file → { file: { "rule | value": count } } */
export function tally(byFile) {
  const out = {};
  for (const file of Object.keys(byFile).sort()) {
    const counts = {};
    for (const f of byFile[file]) { const key = `${f.rule} | ${f.value}`; counts[key] = (counts[key] ?? 0) + 1; }
    if (Object.keys(counts).length) out[file] = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
  }
  return out;
}

/** What grew past the baseline, and what shrank below it. */
export function compare(now, baseline) {
  const grew = [], shrank = [];
  for (const file of new Set([...Object.keys(now), ...Object.keys(baseline)])) {
    const a = now[file] ?? {}, b = baseline[file] ?? {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const diff = (a[key] ?? 0) - (b[key] ?? 0);
      if (diff > 0) grew.push({ file, key, count: a[key], allowed: b[key] ?? 0 });
      if (diff < 0) shrank.push({ file, key, count: a[key] ?? 0, allowed: b[key] });
    }
  }
  return { grew, shrank };
}

const HELP = {
  "raw-color": "색은 토큰으로 (§3)", "old-token": "폐기 예정 토큰: --ink / --paper 사용 (§3)", "stage-token": "랜딩 전용 토큰 (§2)",
  "font-size": "--fs-* 사용 (§4)", "font-family": "--font-sans / --font-label 사용 (§4)", breakpoint: "1000 / 900 / 560px만 사용 (§5)",
  shadow: "Sheet에는 그림자 없음 (§2)", blur: "Sheet에는 blur 없음 (§2)", radius: "모서리는 0, 점만 50% (§2)",
  loop: "Sheet에는 반복 애니메이션 없음 (§8)", "design-ok": "선언 바로 뒤에 /* design-ok: 이유 */ (§12)",
};

function main(args) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const baselinePath = path.join(root, "scripts/design-baseline.json");
  const byFile = {};
  for (const dir of ["app", "components"]) for (const entry of readdirSync(path.join(root, dir), { recursive: true })) {
    const file = `${dir}/${String(entry).replaceAll("\\", "/")}`;
    if (/\.(css|tsx?|jsx?)$/.test(file)) byFile[file] = checkFile(file, readFileSync(path.join(root, file), "utf8"));
  }
  const now = tally(byFile), baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : {};
  const { grew, shrank } = compare(now, baseline);
  const total = (t) => Object.values(t).flatMap(Object.values).reduce((n, c) => n + c, 0);

  if (grew.length && !args.includes("--accept-new")) {
    console.error("디자인 시스템에서 벗어난 값이 새로 생겼습니다. docs/design/DESIGN_SYSTEM.md 참고\n");
    for (const { file, key, count, allowed } of grew) {
      const [rule] = key.split(" | ");
      const at = byFile[file].filter((f) => `${f.rule} | ${f.value}` === key).map((f) => f.line);
      console.error(`  ${file}:${at.join(",")}  ${key}  (${count}개, 기준선 ${allowed}개)\n      → ${HELP[rule]}`);
    }
    return 1;
  }
  if (args.includes("--update") || args.includes("--accept-new")) {
    writeFileSync(baselinePath, `${JSON.stringify(now, null, 2)}\n`);
    console.log(`기준선을 저장했습니다: ${total(baseline)} → ${total(now)}개`);
    return 0;
  }
  console.log(`디자인 검사 통과: 새 위반 없음 (정리할 기존 위반 ${total(now)}개)`);
  if (shrank.length) console.log("기존 위반이 줄었습니다. `npm run check:design -- --update`로 기준선을 낮춰 주세요.");
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
