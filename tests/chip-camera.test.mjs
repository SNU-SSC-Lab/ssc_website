import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { blockCam, entrySide, screenRect, storyCam, heroCam, waferAmount } from "../lib/chip/camera.mjs";
import { blockFor, slugOf, PAGE_TARGETS } from "../lib/chip/targets.mjs";

const W = 1920, H = 1080;

test("a block flown to lands inside the screen, right of the text column", () => {
  const bbox = [668, 878, 1023, 1169];
  const cam = blockCam(bbox, W, H);
  const r = screenRect(bbox, cam, W, H, 1);
  assert.ok(r.left > W * 0.35 && r.right <= W, `left ${r.left} right ${r.right}`);
  assert.ok(r.top >= 0 && r.bottom <= H, `top ${r.top} bottom ${r.bottom}`);
});

test("the landing story ends on the wafer, and only then shows it", () => {
  const hero = heroCam(1, 0, W, H);
  assert.deepEqual(storyCam(hero, 0, W, H).lz, hero.lz);
  assert.ok(storyCam(hero, 3, W, H).lz > storyCam(hero, 1, W, H).lz + 3);   // zoomed far out
  assert.equal(waferAmount(1), 0);
  assert.equal(waferAmount(3), 1);
});

test("content enters from the block's side; whole-chip targets rise from below", () => {
  assert.deepEqual(entrySide([700, 950], 0).map((v) => Math.sign(v) || 0), [-1, 0]);
  assert.deepEqual(entrySide([1200, 950], 0).map((v) => Math.sign(v) || 0), [1, 0]);
  assert.deepEqual(entrySide([950, 950], 2), [0, 0.2]);
});

test("every page with a place on the chip resolves to a block", () => {
  const modules = ["u_controller", "u_weights", "u_rx", "u_acc", "u_tx"].map((inst, i) => ({ id: i + 1, inst, bbox: [0, 0, 1, 1], center: [0, 0] }));
  for (const slug of Object.keys(PAGE_TARGETS)) assert.ok(blockFor(slug, modules), slug);
  assert.equal(blockFor("nowhere", modules), null);
  assert.equal(slugOf("/ko/members"), "members");
  assert.equal(slugOf("/en/programs/study"), "programs");
  assert.equal(slugOf("/ko"), "");
});

test("every page lands on its own part of the chip (frames do not overlap; the gallery is the whole die)", () => {
  const { modules } = JSON.parse(readFileSync(new URL("../public/chip/chip.json", import.meta.url)));
  const slugs = Object.keys(PAGE_TARGETS).filter((s) => s !== "gallery");
  const box = Object.fromEntries(slugs.map((s) => [s, blockFor(s, modules).bbox]));
  for (const a of slugs) for (const b of slugs) {
    if (a >= b) continue;
    const [p, q] = [box[a], box[b]];
    const overlap = Math.max(0, Math.min(p[2], q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[3], q[3]) - Math.max(p[1], q[1]));
    assert.equal(overlap, 0, `${a} and ${b} overlap`);
  }
});
