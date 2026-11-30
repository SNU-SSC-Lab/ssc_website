// Each page of the site is a place on team 05's chip (v_ternary8). The nav groups follow the chip's own
// structure: core logic, the datapath and its clock, and the power / IO ring around it.
import { CORE, DIE } from "./camera.mjs";

export const GROUPS = {
  ssc: { category: "CORE LOGIC" },
  activity: { category: "DATAPATH · CLOCK" },
  infra: { category: "POWER · IO" },
};

/** slug → where it lives on the chip. `as` is the name the page shows for its block: the chip is team 05's, but
 *  the site uses it as a concept (poetic licence), so each page names its block after what the page is about. */
/** slug → where it lives on the chip. `inst` is a block from chip.json (it is lit when the page opens); `frame` is
 *  the part of the chip the flight lands on, in chip µm [x0, y0, x1, y1]. Frames do not overlap, so every page
 *  passes over its own place. Positions come from team 05's core DEF (module centroids and the core's pins). */
export const PAGE_TARGETS = {
  about: { group: "ssc", inst: "u_controller", as: ["u_manifesto", "ssc_core_ctrl"], frame: [815, 1035, 995, 1215] },              // controller, mid-core
  members: { group: "ssc", inst: "u_weights", as: ["u_crew", "people_shift_reg"], frame: [690, 850, 870, 1030] },               // weight registers, west
  contact: { group: "ssc", inst: "u_rx", as: ["u_inbox", "hello_rx"], frame: [600, 620, 780, 800], label: "MSG_IN[7:0] · REQ_VALID" },   // where data comes in
  // the accumulator is the largest block: its lower half is the programs page, its upper half the server page
  programs: { group: "activity", inst: "u_acc", as: ["u_curriculum", "skill_accumulator"], split: [952, -1], frame: [977, 814, 1157, 994] },   // accumulator, lower half
  schedule: { group: "activity", inst: "CLK", as: ["u_calendar", "club_clock_tree"], special: 1, frame: [610, 1075, 805, 1255], ring: true },   // the clock pin the tree grows from
  news: { group: "activity", inst: "u_tx", as: ["u_broadcast", "news_tx"], frame: [1190, 820, 1340, 1080], label: "NEWS_OUT · PUB_VALID", ring: true }, // where results go out
  gallery: { group: "activity", inst: "DIE", as: ["u_frame_buffer", "moments_mem"], special: 2, ring: CORE },                                    // the whole die
  server: { group: "infra", inst: "u_acc", as: ["u_compute", "gpu_farm_acc"], split: [952, 1], frame: [1005, 1050, 1185, 1230] },     // accumulator, upper half
};

const SPECIAL_BLOCKS = {
  1: { id: 0, special: 1, module: "clock tree (CTS)", cells: 25, bbox: CORE, center: [950, 950] },
  2: { id: 0, special: 2, module: "v_ternary8_chip_top", cells: 348, bbox: DIE, center: [950, 950] },
  3: { id: 0, special: 3, module: "pad ring · PVDD / PVSS", cells: 21, bbox: DIE, center: [950, 950] },
};

// `box` is what lights up: the module's own box (half of it for a split block), or the frame for the whole-chip
// pages. Flights centre on it and the page opens out of it; `bbox` stays the page's frame (its own place on the chip).
const withFrame = (block, frame) => {
  let box = block.special ? (frame ?? block.bbox) : block.bbox;
  if (block.split) box = block.split[1] > 0 ? [box[0], block.split[0], box[2], box[3]] : [box[0], box[1], box[2], block.split[0]];
  const framed = frame ? { ...block, bbox: frame, center: [(frame[0] + frame[2]) / 2, (frame[1] + frame[3]) / 2] } : block;
  return { ...framed, box };
};

/** The block a page flies to, from the chip data (chip.json modules). */
export function blockFor(slug, modules) {
  const t = PAGE_TARGETS[slug];
  if (!t) return null;
  const named = (b) => (t.as ? { ...b, inst: t.as[0], module: t.as[1] } : b);
  // `ring`: blocks with no clean cell outline of their own (the clock tree, the whole chip, a scattered module)
  // get a drawn rectangle instead: their box, or the given one (the gallery rings the core, which is on screen)
  const ringed = (b) => (t.ring && b ? { ...b, ring: t.ring === true ? b.box : t.ring } : b);
  if (t.special) return ringed(withFrame(named({ ...SPECIAL_BLOCKS[t.special], inst: t.inst }), t.frame));
  const m = modules.find((b) => b.inst === t.inst);
  return m ? ringed(withFrame(named({ ...m, special: 0, ...(t.label ? { port: t.label } : {}), ...(t.split ? { split: t.split } : {}) }), t.frame)) : null;
}

/** "/ko/members/x" → "members" (the first segment after the locale). */
export function slugOf(pathname) {
  const parts = String(pathname || "").split("/").filter(Boolean);
  return parts[1] ?? "";
}
