import assert from "node:assert/strict";
import { test } from "node:test";
// Node strips the types of a .ts file it imports; data/projects.ts has no imports of its own for that reason.
import { projects, SUBMISSION_STATUS, STEPS, timeline, overview, deviceTeam, relatedActivity, commonPins } from "../data/projects.ts";

// Everything the page prints (sources and members are kept in the data but never rendered).
function rendered(p) {
  const omit = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));
  return JSON.stringify({ ...omit(p, ["members"]), metrics: p.metrics.map((m) => omit(m, ["source"])), diagram: omit(p.diagram, ["source"]) });
}

const TOP_NAMES = /v_census8_top|census8_sop28|t2_top|v_match4_top|v_ternary8_top|ternary8_sop28|TERNARY8_CHIP|B4_bgr_chip_top|ldo_chip_top/i;
const PRIVATE = /@[\w.-]+\.\w|github\.com|SNU-SSC-Lab|circuit-team-0\d|ssc30|polaris|sandbox|PDK|NSPL|auCdl|표준셀|standard cell/i;

test("six chips: four V-Core and two P-Core, with the fields the page needs", () => {
  assert.equal(projects.length, 6);
  assert.deepEqual(projects.map((p) => p.track), ["v-core", "v-core", "v-core", "v-core", "p-core", "p-core"]);
  assert.equal(new Set(projects.map((p) => p.id)).size, 6);
  for (const p of projects) {
    for (const key of ["title_ko", "title_en", "summary_ko", "summary_en", "intro_ko", "intro_en"]) assert.ok(p[key].length > 5, `${p.id}.${key}`);
    assert.ok(p.metrics.length >= 2 && p.metrics.length <= 4, `${p.id}: 2–4 metrics`);
    assert.ok(Number.isInteger(p.stage.step) && p.stage.step >= 0 && p.stage.step < STEPS[p.track].length, `${p.id}: stage`);
    for (const m of p.metrics) {
      assert.ok(m.note.ko && m.note.en, `${p.id} ${m.label.en}: every number says what kind of result it is`);
      assert.match(m.source, /^circuit-team-0\d@/, `${p.id} ${m.label.en}: every number has a source`);
    }
    assert.ok(p.diagram.basis.ko && p.diagram.basis.en, `${p.id}: the figure says what it was drawn from`);
    assert.match(p.diagram.source, /^circuit-team-0\d@/, `${p.id}: the figure has a source`);
  }
});

test("nothing private or undecided reaches the page", () => {
  const page = [...projects.map(rendered), timeline, overview, deviceTeam, relatedActivity, commonPins].map((x) => JSON.stringify(x)).join("\n");
  assert.doesNotMatch(page, TOP_NAMES, "top-cell names are not decided");
  assert.doesNotMatch(page, PRIVATE, "no e-mails, repository links, servers or process-kit details");
  assert.doesNotMatch(page, /실리콘 검증 완료|silicon[- ]verified|제출 완료|submitted/i, "no unconfirmed claims");
  for (const p of projects) {
    assert.deepEqual(p.members, [], `${p.id}: names stay out until consent is on record`);
    assert.equal(p.image, null, `${p.id}: no layout image exists in the team repositories yet`);
  }
});

test("waived DRC results are shown as waivers, never as zero", () => {
  for (const id of ["bgr", "ldo"]) {
    const drc = projects.find((p) => p.id === id).metrics.filter((m) => /DRC/.test(m.label.en));
    assert.equal(drc.length, 1, id);
    assert.match(drc[0].value.ko, /waiver 1건/);
    assert.doesNotMatch(drc[0].value.ko, /0건/);
  }
});

test("team 2's numbers point at its unmerged backend branch through one ref", () => {
  const match4 = projects.find((p) => p.id === "match4");
  for (const src of [...match4.metrics.map((m) => m.source), match4.diagram.source]) {
    assert.match(src, /^circuit-team-02@backend\/t2-pre-signoff-20261121-03f7425:/);
  }
});

test("the submission status lives in one constant", () => {
  for (const p of projects) assert.equal(p.status, SUBMISSION_STATUS);
});

test("the last timeline entry has no specific date", () => {
  const last = timeline.at(-1);
  assert.doesNotMatch(last.when.ko, /\d+\/\d+/);
  assert.match(last.when.ko, /2027 상반기/);
});

test("the common interface is 13 pins", () => {
  const width = (name) => (/\[3:0\]/.test(name) ? 4 : 1);
  assert.equal(commonPins.reduce((n, pin) => n + width(pin.name), 0), 13);
});
