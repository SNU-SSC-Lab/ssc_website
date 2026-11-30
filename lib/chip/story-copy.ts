import { memberGroups, type Locale } from "@/lib/site-data";
import { filterCompleteMemberEntries } from "@/lib/member-directory.mjs";

// active members, counted from the roster like the about page (past members left out)
const MEMBERS = String(memberGroups.filter((g) => g.key !== "past").reduce((n, g) => n + filterCompleteMemberEntries(g.members).length, 0));

// Landing story beside the chip stage. Scene i (1–3) is reached when the i-th section fills the screen.
// Figures: members from the directory, programs from program-data, one chip (team 05's v_ternary8).
const SLOGAN = "Designing tomorrow’s\nsemiconductors,\ntogether.";

export const storyCopy: Record<Locale, {
  kicker: string;
  /** the English slogan, the same on both locales; "*word*" in the titles below = the bold word */
  slogan: string;
  /** a Korean line under the slogan (Korean page only) */
  sub: string | null;
  lockup: string;
  readout: { die: string; wires: string; metals: string; signal: string; live: string };
  about: { kicker: string; title: string; body: string; stats: [string, string][] };
  design: { kicker: string; title: string; body: string; rows: [string, string][] };
  process: { kicker: string; title: string; body: string; steps: [string, string][] };
}> = {
  ko: {
    kicker: "SSC · MYCHIP",
    slogan: SLOGAN, sub: "반도체의 내일을, *함께* 설계합니다.", lockup: "서울대학교\n반도체 동아리",
    readout: { die: "DIE", wires: "WIRES", metals: "METALS", signal: "SIGNAL", live: "LIVE" },
    about: {
      kicker: "01 / ABOUT SSC", title: "*설계*부터 공정, 소자까지.",
      body: "SNU SemiCon은 반도체를 처음부터 끝까지 직접 해 보는 동아리입니다. 회로를 설계하고, 공정을 배우고, 소자를 이해합니다.",
      stats: [[MEMBERS, "MEMBERS"], ["04", "PROGRAMS"], ["01", "CHIP · V_TERNARY8"]],
    },
    design: {
      kicker: "02 / DESIGN", title: "*RTL*에서 GDS까지.",
      body: "뒤에 보이는 칩은 SSC 회로팀이 실제로 설계한 칩을 바탕으로 만들었습니다. 동작을 코드로 쓰고, 게이트로 바꾸고, 셀을 놓고 선을 잇습니다.",
      rows: [["RTL", "Verilog로 동작을 씁니다"], ["Synthesis", "논리 게이트로 바꿉니다"], ["Place & Route", "셀 347개를 놓고 배선 5,781개를 잇습니다"], ["Signoff", "DRC · LVS · 타이밍을 통과시킵니다"]],
    },
    process: {
      kicker: "03 / PROCESS", title: "한 장의 *웨이퍼* 위에서.",
      body: "설계한 칩은 웨이퍼 위에 수백 개씩 찍혀 나옵니다. 빛과 열과 화학으로 층을 하나씩 쌓는 공정을 함께 공부합니다.",
      steps: [["산화 · Oxidation", "1,000 °C"], ["노광 · Lithography", "365 nm"], ["식각 · Etch", "RIE"], ["이온 주입 · Implant", "B / P"], ["증착 · Deposition", "CVD"], ["평탄화 · CMP", "±5 nm"], ["금속 배선 · Metal", "MET1–3"]],
    },
  },
  en: {
    kicker: "SSC · MYCHIP",
    slogan: SLOGAN, sub: null, lockup: "Seoul National University\nSemiconductor Club",
    readout: { die: "DIE", wires: "WIRES", metals: "METALS", signal: "SIGNAL", live: "LIVE" },
    about: {
      kicker: "01 / ABOUT SSC", title: "From *design* to process to device.",
      body: "SNU SemiCon is a club that takes semiconductors end to end: we design circuits, learn the fab process, and understand the devices.",
      stats: [[MEMBERS, "MEMBERS"], ["04", "PROGRAMS"], ["01", "CHIP · V_TERNARY8"]],
    },
    design: {
      kicker: "02 / DESIGN", title: "From *RTL* to GDS.",
      body: "The chip behind this text is built from one our circuit team actually designed. We write behaviour as code, turn it into gates, place the cells and route the wires.",
      rows: [["RTL", "Describe behaviour in Verilog"], ["Synthesis", "Turn it into logic gates"], ["Place & Route", "Place 347 cells, route 5,781 wires"], ["Signoff", "Pass DRC · LVS · timing"]],
    },
    process: {
      kicker: "03 / PROCESS", title: "On a single *wafer*.",
      body: "A finished design is printed hundreds of times across a wafer. Together we study the process that builds it layer by layer with light, heat and chemistry.",
      steps: [["Oxidation", "1,000 °C"], ["Lithography", "365 nm"], ["Etch", "RIE"], ["Implant", "B / P"], ["Deposition", "CVD"], ["CMP", "±5 nm"], ["Metal", "MET1–3"]],
    },
  },
};
