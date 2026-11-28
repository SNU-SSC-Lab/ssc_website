// Each page of the site is a place on team 05's chip (v_ternary8). The nav groups follow the chip's own
// structure: core logic, the datapath and its clock, and the power / IO ring around it.
import { CORE, DIE } from "./camera.mjs";

export const GROUPS = {
  ssc: { category: "CORE LOGIC" },
  activity: { category: "DATAPATH · CLOCK" },
  infra: { category: "POWER · IO" },
};

/** slug → where it lives on the chip. `inst` is a block from chip.json; `special` is a target that is not one block. */
export const PAGE_TARGETS = {
  about: { group: "ssc", inst: "u_controller" },
  members: { group: "ssc", inst: "u_weights" },
  contact: { group: "ssc", inst: "u_rx" },
  programs: { group: "activity", inst: "u_acc" },
  schedule: { group: "activity", inst: "CLK", special: 1 },
  news: { group: "activity", inst: "u_tx" },
  gallery: { group: "activity", inst: "DIE", special: 2 },
  server: { group: "infra", inst: "PAD RING", special: 3 },
};

const SPECIAL_BLOCKS = {
  1: { id: 0, special: 1, module: "clock tree (CTS)", cells: 25, bbox: CORE, center: [950, 950] },
  2: { id: 0, special: 2, module: "v_ternary8_chip_top", cells: 348, bbox: DIE, center: [950, 950] },
  3: { id: 0, special: 3, module: "pad ring · PVDD / PVSS", cells: 21, bbox: DIE, center: [950, 950] },
};

/** The block a page flies to, from the chip data (chip.json modules). */
export function blockFor(slug, modules) {
  const t = PAGE_TARGETS[slug];
  if (!t) return null;
  if (t.special) return { ...SPECIAL_BLOCKS[t.special], inst: t.inst };
  const m = modules.find((b) => b.inst === t.inst);
  return m ? { ...m, special: 0 } : null;
}

/** "/ko/members/x" → "members" (the first segment after the locale). */
export function slugOf(pathname) {
  const parts = String(pathname || "").split("/").filter(Boolean);
  return parts[1] ?? "";
}
