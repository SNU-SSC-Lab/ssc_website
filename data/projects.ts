// MyChip chip-design project (2026 fall), shown at /[locale]/programs/chip-design/mychip-2026-fall.
//
// Every number below comes from a team repository under the SNU-SSC-Lab organisation; `source` names the file
// (repository@ref:path). Sources and members are kept for the officers and never rendered: the page is a server
// component and only the fields it prints reach the browser.
//
// Rules this file keeps (see the PR that added it):
// - no real names, GitHub ids, e-mails or student numbers; `members` stays empty until consent is on record
// - no top-cell names (not decided yet), no process-kit / cell-library / rule details, no repository links
// - a value is a design-stage result (simulation, synthesis, verification tool), never a silicon measurement
// - the stage is the last step with a real report or release behind it, not a README template line
//
// Written in Korean first; the English says the same thing.

export type Text = { ko: string; en: string };

export type Metric = {
  label: Text;
  value: Text;
  /** what kind of number this is, shown next to it: simulation corner, tool, or "target" */
  note: Text;
  /** repository@ref:path of the report the value was read from (not rendered) */
  source: string;
};

export type Track = "v-core" | "p-core";

export type Project = {
  id: string;
  track: Track;
  /** "Census8", "BGR", … shown after the track name */
  code: string;
  title_ko: string;
  title_en: string;
  /** one line */
  summary_ko: string;
  summary_en: string;
  /** two or three sentences a non-major can follow */
  intro_ko: string;
  intro_en: string;
  /** index into the track's steps (STEPS below) of the last step with evidence, and how to say it */
  stage: { step: number; label: Text };
  metrics: Metric[];
  /** a whole-chip layout view from the team's repository; null when there is none (no cell close-ups) */
  image: { src: string; alt: Text } | null;
  /** the card's block diagram (components/projects-diagrams.tsx, keyed by id): what it was drawn from.
   *  `basis` is printed under the figure; `source` names the files (not rendered). */
  diagram: { basis: Text; source: string };
  /** hidden: names stay out until each member's consent to publication is on record */
  members: string[];
  memberCount: number;
  status: Text;
};

export const STEPS: Record<Track, Text[]> = {
  "v-core": [
    { ko: "RTL", en: "RTL" },
    { ko: "합성", en: "Synthesis" },
    { ko: "배치배선", en: "Place & route" },
    { ko: "DRC/LVS", en: "DRC/LVS" },
  ],
  "p-core": [
    { ko: "회로 설계", en: "Circuit" },
    { ko: "레이아웃", en: "Layout" },
    { ko: "DRC/LVS", en: "DRC/LVS" },
  ],
};

// The submission status shown on every card. This is the only place to change it: officers set it to
// { ko: "제출 완료", en: "Submitted" } once the submission is confirmed.
export const SUBMISSION_STATUS: Text = { ko: "설계 완료 · MyChip 2026년 4차 제출 준비", en: "Design complete · preparing the 4th MyChip 2026 submission" };

const same = (s: string): Text => ({ ko: s, en: s });

// Team 2's physical-design numbers are on its backend branch, NOT merged into main yet (checked 2026-12-21).
// When team 2 merges it, change only this ref to "circuit-team-02@main"; the paths under src/backend/ stay the same.
const T2_REF = "circuit-team-02@backend/t2-pre-signoff-20261121-03f7425"; // backend 브랜치, main 미병합
const SYNTH_TT: Text = { ko: "합성 결과 · TT corner", en: "Synthesis · TT corner" };
const FUNC_SIM: Text = { ko: "기능 시뮬레이션", en: "Functional simulation" };
const SIGNOFF: Text = { ko: "검증 도구 결과 · 칩 전체", en: "Verification tool · whole chip" };

const TERNARY_INTRO = {
  ko: "부호 있는 8비트 입력 여덟 개에 −1·0·+1 가운데 하나인 가중치를 하나씩 곱해 모두 더하고, 12비트 결과를 돌려줍니다. 곱셈기 없이 '더하기·빼기·건너뛰기'만으로 계산하므로, 작은 칩에서도 영상 신경망의 연산 블록을 만들 수 있습니다.",
  en: "It multiplies eight signed 8-bit inputs by weights that are each −1, 0 or +1, adds them up and returns a 12-bit result. With no multiplier, only add, subtract or skip, a small chip can still hold a building block of an image neural network.",
};

export const projects: Project[] = [
  {
    id: "census8",
    track: "v-core",
    code: "Census8",
    title_ko: "3×3 Census 특징 추출",
    title_en: "3×3 Census feature extraction",
    summary_ko: "주변 픽셀 여덟 개가 중심보다 어두운지를 8비트로 표시하는 칩",
    summary_en: "A chip that marks, in 8 bits, which of eight neighbouring pixels are darker than the centre",
    intro_ko: "영상의 3×3 픽셀 조각(9바이트)을 받아, 가운데 픽셀을 둘러싼 여덟 픽셀이 중심보다 어두우면 1, 아니면 0을 한 비트씩 적어 1바이트로 돌려줍니다. 밝기 값이 아니라 '어둡다·밝다'만 남기므로 조명이 바뀌어도 모양을 안정적으로 비교할 수 있어, 깊이 추정 같은 영상 처리의 첫 단계로 쓰입니다.",
    intro_en: "It takes a 3×3 patch of an image (9 bytes) and writes one bit per neighbour, 1 if that pixel is darker than the centre and 0 if not, returning a single byte. Keeping only darker-or-not instead of brightness makes shapes comparable even when the lighting changes, which is why it is a first step in image processing such as depth estimation.",
    stage: { step: 3, label: { ko: "DRC/LVS 통과 · 칩 전체", en: "DRC/LVS passed · whole chip" } },
    metrics: [
      {
        label: { ko: "셀 면적", en: "Cell area" },
        value: same("199,411 µm²"),
        note: SYNTH_TT,
        source: "circuit-team-01@main:mychip/1-synth/reports/area.rpt (Cell-Area 199411.202)",
      },
      {
        label: { ko: "셀 · 플립플롭", en: "Cells · flip-flops" },
        value: { ko: "272개 · 52개", en: "272 · 52" },
        note: SYNTH_TT,
        source: "circuit-team-01@main:mychip/1-synth/reports/qor.rpt (Leaf 272, Sequential 52)",
      },
      {
        label: { ko: "시험 통과", en: "Tests passed" },
        value: { ko: "1,326개 작업 · 불일치 0", en: "1,326 jobs · 0 mismatches" },
        note: FUNC_SIM,
        source: "circuit-team-01@main:mychip/1-synth/README.md (RTL·v2 gate 8 suites, 1,326 completed + 25 reset-cancelled, 0 mismatches)",
      },
      {
        label: { ko: "DRC · LVS", en: "DRC · LVS" },
        value: { ko: "위반 0건 · 일치", en: "0 violations · match" },
        note: SIGNOFF,
        source: "circuit-team-01@main:mychip/3-signoff/drc.rpt, lvs.rpt, README.md (209 rulechecks 0 results; LVS CORRECT)",
      },
    ],
    image: null,
    diagram: {
      basis: { ko: "팀 RTL의 모듈 구조를 기준으로 그린 블록도", en: "Block diagram drawn from the team's RTL module structure" },
      source: "circuit-team-01@main:src/projects/census8/rtl/ (v_census8_top.v, census8/census8_core.v, cmp_lt8.v, nibble_rx.v, nibble_tx.v)",
    },
    members: [],
    memberCount: 3,
    status: SUBMISSION_STATUS,
  },
  {
    id: "match4",
    track: "v-core",
    code: "Match4",
    title_ko: "해밍 거리와 4후보 최소비용 선택",
    title_en: "Hamming distance and 4-candidate minimum-cost selection",
    summary_ko: "기준값과 가장 비슷한 후보를 네 개 가운데서 골라 주는 칩",
    summary_en: "A chip that picks, out of four candidates, the one closest to a reference",
    intro_ko: "기준값 하나와 후보 네 개(각 8비트)를 받아 서로 다른 비트 수(해밍 거리)를 세고, 가장 적게 다른 후보의 번호와 그 거리를 1바이트로 돌려줍니다. 가장 가까운 후보가 둘 이상이면 동률 표시를 함께 냅니다. Census 칩이 만든 특징끼리 비교해 '어느 쪽이 같은 지점인가'를 고르는 단계에 해당합니다.",
    intro_en: "It takes one reference and four candidates (8 bits each), counts how many bits differ (the Hamming distance) and returns, in one byte, the number of the closest candidate and its distance. When two or more candidates tie, it says so. This is the step that compares Census features to decide which candidate is the same point.",
    stage: { step: 2, label: { ko: "배치배선 완료 · 공식 DRC/LVS 전", en: "Placed & routed · official DRC/LVS pending" } },
    metrics: [
      {
        label: { ko: "셀 면적", en: "Cell area" },
        value: same("184,205 µm²"),
        note: SYNTH_TT,
        source: `${T2_REF}:src/backend/docs/RUN_20261121_KO.md (Liberty area 184,204.8 µm²)`,
      },
      {
        // README_RTL.md §7 says 67 flip-flops: a generic-gate synthesis of the RTL before the reset fix (PR #3).
        // The physical design was built from the reset-fixed RTL, whose synthesis has 65 (RUN_20261121_KO.md,
        // and RC1H_REVIEW_KO.md: "원래 65개 FF"). The page uses the synthesis the layout was built from.
        // Both files are on team 2's backend branch, not merged into main yet (see T2_REF).
        label: { ko: "셀 · 플립플롭", en: "Cells · flip-flops" },
        value: { ko: "299개 · 65개", en: "299 · 65" },
        note: SYNTH_TT,
        source: `${T2_REF}:src/backend/docs/RUN_20261121_KO.md (표준셀 299개, FF 65개)`,
      },
      {
        label: { ko: "시험 통과", en: "Tests passed" },
        value: { ko: "83,133개 패킷", en: "83,133 packets" },
        note: FUNC_SIM,
        source: `${T2_REF}:src/backend/docs/RC1H_REVIEW_KO.md (외부 핀: 디지털 패킷 83,133개, reset 165회 통과)`,
      },
    ],
    image: null,
    diagram: {
      basis: { ko: "팀 RTL의 모듈 구조를 기준으로 그린 블록도", en: "Block diagram drawn from the team's RTL module structure" },
      source: `${T2_REF}:src/rtl/t2_top.v, src/rtl/t2_hamming_core.v`,
    },
    members: [],
    memberCount: 3,
    status: SUBMISSION_STATUS,
  },
  {
    id: "ternary8-a",
    track: "v-core",
    code: "Ternary8 (3-A)",
    title_ko: "8항 삼진 가중치 내적",
    title_en: "8-term ternary-weight dot product",
    summary_ko: "−1·0·+1 가중치 여덟 개로 입력 여덟 개의 가중합을 구하는 칩",
    summary_en: "A chip that computes a weighted sum of eight inputs with eight −1/0/+1 weights",
    intro_ko: `${TERNARY_INTRO.ko} 3-A는 3-B와 같은 사양을 다른 팀이 따로 구현한 칩이며, 두 칩 모두 같은 정답 모델과 비트 단위로 맞춰 서로 바꿔 끼워도 같은 결과를 내도록 했습니다.`,
    intro_en: `${TERNARY_INTRO.en} 3-A is a separate implementation of the same specification as 3-B by another team; both match the same reference model bit for bit, so either chip gives the same result.`,
    stage: { step: 3, label: { ko: "DRC/LVS 통과 · 칩 전체", en: "DRC/LVS passed · whole chip" } },
    metrics: [
      {
        // The layout was built from the Yosys 0.33 netlist (chip-openflow17b README: "논리 437셀"); the Genus run
        // in synth-20261128 (325 cells, 64 flops) is a cross-check, not the netlist that was placed.
        label: { ko: "셀 · 플립플롭", en: "Cells · flip-flops" },
        value: { ko: "437개 · 66개", en: "437 · 66" },
        note: SYNTH_TT,
        source: "circuit-team-05@main:verification/reliability/golden/synth-20261128/README.md (RTL ↔ Yosys CI형 0.33: 437셀, flop 66); chip-openflow17b-20261129/README.md",
      },
      {
        label: { ko: "시험 통과", en: "Tests passed" },
        value: { ko: "42,907개 작업", en: "42,907 jobs" },
        note: FUNC_SIM,
        source: "circuit-team-05@main:verification/reliability/golden/synth-20261128/README.md (6개 시험, 각 42,907작업 통과)",
      },
      {
        label: { ko: "DRC · LVS", en: "DRC · LVS" },
        value: { ko: "위반 0건 · 일치", en: "0 violations · match" },
        note: SIGNOFF,
        source: "circuit-team-05@main:verification/reliability/golden/chip-openflow17b-20261129/README.md (Calibre DRC 0, ANT 0, LVS CORRECT for the 28-pin chip)",
      },
    ],
    image: null,
    diagram: {
      basis: { ko: "팀 RTL의 모듈 구조를 기준으로 그린 블록도", en: "Block diagram drawn from the team's RTL module structure" },
      source: "circuit-team-05@main:src/ (nibble_rx, weight_shift_reg, ternary_decoder, ternary_term, adder12, accumulator_reg, illegal_flag_reg, dot8_controller, result_tx)",
    },
    members: [],
    memberCount: 3,
    status: SUBMISSION_STATUS,
  },
  {
    id: "ternary8-b",
    track: "v-core",
    code: "Ternary8 (3-B)",
    title_ko: "8항 삼진 가중치 내적",
    title_en: "8-term ternary-weight dot product",
    summary_ko: "−1·0·+1 가중치 여덟 개로 입력 여덟 개의 가중합을 구하는 칩",
    summary_en: "A chip that computes a weighted sum of eight inputs with eight −1/0/+1 weights",
    intro_ko: `${TERNARY_INTRO.ko} 3-B는 3-A와 같은 사양을 독립적으로 구현했고, 패드까지 포함한 칩 전체 도면을 시제품으로 묶어 검증했습니다.`,
    intro_en: `${TERNARY_INTRO.en} 3-B implements the same specification as 3-A independently and verified a prototype of the whole chip, pads included.`,
    stage: { step: 3, label: { ko: "DRC/LVS 통과 · 칩 전체 시제품", en: "DRC/LVS passed · whole-chip prototype" } },
    metrics: [
      {
        label: { ko: "셀 면적", en: "Cell area" },
        value: same("195,034 µm²"),
        note: SYNTH_TT,
        source: "circuit-team-03@main:docs/SYNTHESIS_HANDOFF.md (Area 195,033.596 μm²; 307 cells; 68 DFF)",
      },
      {
        label: { ko: "셀 · 플립플롭", en: "Cells · flip-flops" },
        value: { ko: "307개 · 68개", en: "307 · 68" },
        note: SYNTH_TT,
        source: "circuit-team-03@main:docs/SYNTHESIS_HANDOFF.md; docs/PHYSICAL_IMPLEMENTATION.md (합성 307 + CTS 8)",
      },
      {
        label: { ko: "시험 통과", en: "Tests passed" },
        value: { ko: "24,779개 작업 · 오류 0", en: "24,779 jobs · 0 errors" },
        note: FUNC_SIM,
        source: "circuit-team-03@main:docs/PHYSICAL_IMPLEMENTATION.md (RTL Xcelium, gate-level 24,779 jobs, 0 errors)",
      },
      {
        label: { ko: "DRC · LVS", en: "DRC · LVS" },
        value: { ko: "위반 0건 · 일치", en: "0 violations · match" },
        note: SIGNOFF,
        source: "circuit-team-03@ternary8-chiptop-gds-v1:mychip/4-chiptop/RELEASE_GDS_v1.md, drc.rpt, lvs.rpt (DRC 0, antenna 0, LVS CORRECT)",
      },
    ],
    image: null,
    diagram: {
      basis: { ko: "팀 RTL의 모듈 구조를 기준으로 그린 블록도", en: "Block diagram drawn from the team's RTL module structure" },
      source: "circuit-team-03@main:src/rtl/v_ternary8_top.v (t8_nibble_rx, dot8_core, ternary_term, t8_nibble_tx)",
    },
    members: [],
    memberCount: 3,
    status: SUBMISSION_STATUS,
  },
  {
    id: "bgr",
    track: "p-core",
    code: "BGR",
    title_ko: "1차 온도보상 기준전압 + 기동 회로",
    title_en: "First-order temperature-compensated reference with start-up",
    summary_ko: "온도가 바뀌어도 거의 일정한 약 1.2 V 기준전압을 만드는 회로",
    summary_en: "A circuit that makes a reference of about 1.2 V that barely moves with temperature",
    intro_ko: "트랜지스터에 걸리는 전압은 온도가 오르면 줄어들고, 두 트랜지스터 전압의 차이는 반대로 늘어납니다. 두 성질을 알맞은 비율로 더해 온도 영향을 1차로 상쇄한 기준전압을 만들고, 전원을 켰을 때 회로가 0 V에 멈춰 있지 않도록 깨워 주는 기동 회로를 함께 넣었습니다.",
    intro_en: "The voltage across a transistor falls as temperature rises, while the difference between two transistor voltages rises. Adding the two in the right ratio cancels the first-order temperature effect, and a start-up circuit makes sure the reference does not stay stuck at 0 V when power comes on.",
    stage: { step: 2, label: { ko: "DRC/LVS 완료 · waiver 1건", en: "DRC/LVS done · 1 waiver" } },
    metrics: [
      {
        label: { ko: "목표 기준전압", en: "Target reference" },
        value: same("1.20 V ± 5%"),
        note: { ko: "설계 목표 사양 · 측정값 아님", en: "Design target · not a measurement" },
        source: "circuit-team-04@main:mychip.toml [chip.spec] vref_nominal_v = 1.20, vref_tolerance_pct = 5",
      },
      {
        // Not "DRC 0": one result remains and was waived on the fab's answer (README_검증요약.txt).
        label: { ko: "DRC", en: "DRC" },
        value: { ko: "waiver 1건", en: "1 waiver" },
        note: { ko: "검증 도구 결과 · 제작 기관 답변에 따른 예외", en: "Verification tool · exception accepted by the fab" },
        source: "circuit-team-04@main:mychip/3-signoff/drc.rpt (209 rulechecks, 1 result); src/README_검증요약.txt (waive)",
      },
      {
        label: { ko: "LVS", en: "LVS" },
        value: { ko: "일치", en: "Match" },
        note: SIGNOFF,
        source: "circuit-team-04@main:mychip/3-signoff/lvs.rpt (CORRECT)",
      },
    ],
    image: null,
    diagram: {
      basis: { ko: "회로도가 저장소에 없어, LVS 보고서의 소자 구성과 사양을 기준으로 그린 개념 블록도", en: "No schematic is in the repository: a conceptual block diagram from the LVS device mix and the specification" },
      source: "circuit-team-04@main:mychip/3-signoff/lvs.rpt (ports VDD VSS VREF EN; MOS, bipolar, resistor and compensation-capacitor instances), mychip.toml [chip.spec]; circuit-integration@main:contract/teams.toml (\"bandgap reference + startup\"). No schematic or netlist is in the repository.",
    },
    members: [],
    memberCount: 3,
    status: SUBMISSION_STATUS,
  },
  {
    id: "ldo",
    track: "p-core",
    code: "LDO",
    title_ko: "외부 기준전압 기반 소전류 LDO",
    title_en: "Low-quiescent-current LDO on an external reference",
    summary_ko: "1.2 V 기준전압을 받아 2.4 V를 안정적으로 내보내는 전원 회로",
    summary_en: "A power circuit that takes a 1.2 V reference and delivers a steady 2.4 V",
    intro_ko: "바깥에서 받은 기준전압을 바탕으로 출력이 약 2.4 V가 되도록 트랜지스터를 계속 조절해, 부하 전류가 0~5 mA 사이에서 바뀌어도 출력 전압을 거의 일정하게 유지합니다. 회로 스스로 쓰는 전류가 작도록 설계했고, 기준전압으로 BGR 칩의 출력을 받는 구성은 검토하고 있습니다.",
    intro_en: "Starting from a reference supplied from outside, it keeps adjusting a transistor so the output stays near 2.4 V while the load current moves anywhere between 0 and 5 mA. It is designed to draw little current itself; feeding it from the BGR chip's output is still under review.",
    stage: { step: 2, label: { ko: "DRC/LVS 완료 · waiver 1건", en: "DRC/LVS done · 1 waiver" } },
    metrics: [
      // The LDO was re-simulated after extraction over 2,160 conditions (typ/best/worst × process corners); these
      // are the worst values over all of them, so the note says so instead of "TT corner".
      {
        label: { ko: "출력 전압", en: "Output voltage" },
        value: same("2.377–2.404 V"),
        note: { ko: "시뮬레이션 · 추출 후 전 코너", en: "Simulation · post-layout, all corners" },
        source: "circuit-team-06@main:src/README_검증요약.txt (VOUT 2.3765~2.4044 V)",
      },
      {
        label: { ko: "위상 여유", en: "Phase margin" },
        value: { ko: "최소 84.5°", en: "≥ 84.5°" },
        note: { ko: "시뮬레이션 · 추출 후 전 코너", en: "Simulation · post-layout, all corners" },
        source: "circuit-team-06@main:src/README_검증요약.txt (PM 최소 84.5 deg)",
      },
      {
        label: { ko: "자체 소비 전류", en: "Quiescent current" },
        value: { ko: "최대 127 µA", en: "≤ 127 µA" },
        note: { ko: "시뮬레이션 · 추출 후 전 코너", en: "Simulation · post-layout, all corners" },
        source: "circuit-team-06@main:src/README_검증요약.txt (Iq 최대 127 uA)",
      },
      {
        // Like the BGR, one DRC result was waived on the fab's answer; LVS is CORRECT.
        label: { ko: "DRC · LVS", en: "DRC · LVS" },
        value: { ko: "waiver 1건 · 일치", en: "1 waiver · match" },
        note: { ko: "검증 도구 결과 · 제작 기관 답변에 따른 예외", en: "Verification tool · exception accepted by the fab" },
        source: "circuit-team-06@main:mychip/3-signoff/drc.rpt, lvs.rpt; src/README_검증요약.txt (DRC 1건 waive, LVS CORRECT)",
      },
    ],
    image: null,
    diagram: {
      basis: { ko: "팀 회로 넷리스트의 구조를 기준으로 그린 블록도", en: "Block diagram drawn from the structure of the team's circuit netlist" },
      source: "circuit-team-06@main:src/netlist/ldo_core.scs (5T OTA, PMOS pass device, 1:1 feedback divider, resistor bias with EN)",
    },
    members: [],
    memberCount: 3,
    status: SUBMISSION_STATUS,
  },
];

/** The process & device team's single card: nothing more until its work starts in earnest. */
export const deviceTeam = {
  title: { ko: "공정소자팀", en: "Process & device team" },
  body: { ko: "TCAD 기반 소자 분석 · 2027 본격 진행 예정", en: "TCAD-based device analysis · in earnest from 2027" },
};

export const overview = {
  title: { ko: "MyChip 칩설계 프로젝트 (2026 2학기)", en: "MyChip chip-design project (Fall 2026)" },
  summary: {
    ko: "학부생들이 0.5 μm CMOS 공정으로 영상(V-Core) 연산 칩과 전원(P-Core) 기준 회로 칩을 직접 설계해 실제 제작 서비스에 도전한 프로젝트",
    en: "Undergraduates designed image-processing (V-Core) chips and power-reference (P-Core) chips themselves in a 0.5 μm CMOS process and took them to a real fabrication service",
  },
  facts: [
    { k: { ko: "제작 서비스", en: "Service" }, v: { ko: "KION·ETRI「내 칩(My Chip) 제작 서비스」 2026년 4차", en: "KION · ETRI “My Chip” fabrication service, 4th round of 2026" } },
    { k: { ko: "공정 · 패키지", en: "Process · package" }, v: same("0.5 μm Analog CMOS · 28-pin SOP") },
    { k: { ko: "시험 칩", en: "Test chips" }, v: { ko: "6개", en: "6" } },
    { k: { ko: "참여", en: "Students" }, v: { ko: "학부생 15명", en: "15 undergraduates" } },
    { k: { ko: "지도", en: "Advisor" }, v: { ko: "김태완 교수님 (서울대)", en: "Prof. Tae-Wan Kim (SNU)" } },
  ],
  vision: {
    ko: "종합반도체회사(IDM)처럼, 칩설계팀이 설계하고 공정소자팀이 구현한다",
    en: "Like an integrated device manufacturer: the chip-design team designs, the process & device team builds",
  },
};

/** The chip-design program's projects, newest first: the list at /programs/chip-design. `number` is the project's place
 *  in the numbering (2.2.1) and never changes, so a new project takes the next number and goes on top. */
export type ProjectEntry = { slug: string; number: number; name: string; term: string; title: Text; summary: Text };
export const projectList: ProjectEntry[] = [
  { slug: "mychip-2026-fall", number: 1, name: "MyChip", term: "2026 FALL", title: overview.title, summary: overview.summary },
];

/** Dates in Korea time. The last entry has no date on purpose: chips come back sometime in the first half of 2027. */
export const timeline: { when: Text; what: Text }[] = [
  { when: { ko: "10/13", en: "Oct 13" }, what: { ko: "프로젝트 공지", en: "Project announced" } },
  { when: { ko: "10/25", en: "Oct 25" }, what: { ko: "칩설계 팀 배정", en: "Chip-design teams formed" } },
  { when: { ko: "11/6–7", en: "Nov 6–7" }, what: { ko: "2기 OT · 첫 세션", en: "2nd-generation orientation · first session" } },
  { when: { ko: "11/12", en: "Nov 12" }, what: { ko: "저장소 작업 시작", en: "Work starts in the team repositories" } },
  { when: { ko: "11/20–21", en: "Nov 20–21" }, what: { ko: "성과공유회", en: "Progress review" } },
  { when: { ko: "11/27–12/12", en: "Nov 27 – Dec 12" }, what: { ko: "집중 설계 기간 (RTL → 합성 → 배치배선 → DRC/LVS)", en: "Intensive design period (RTL → synthesis → place & route → DRC/LVS)" } },
  { when: { ko: "12/7", en: "Dec 7" }, what: { ko: "MyChip 4차 마감", en: "4th MyChip deadline" } },
  { when: { ko: "2027 상반기", en: "H1 2027" }, what: { ko: "실물 칩 수령 후 측정 예정", en: "Measure the chips once they arrive" } },
];

/** The 13 pins every digital chip shares, so all of them plug into the same FPGA tester on one board. */
export const commonPins: { name: string; dir: "in" | "out"; desc: Text }[] = [
  { name: "CLK", dir: "in", desc: { ko: "클록 (초기 목표 10 MHz)", en: "Clock (10 MHz initial target)" } },
  { name: "RST_N", dir: "in", desc: { ko: "리셋 (0일 때 초기화)", en: "Reset (active low)" } },
  { name: "IN[3:0]", dir: "in", desc: { ko: "입력 4비트 (1바이트를 두 번에 나눠 받음)", en: "4-bit input (a byte arrives in two halves)" } },
  { name: "IN_VALID", dir: "in", desc: { ko: "입력이 유효함", en: "Input is valid" } },
  { name: "IN_READY", dir: "out", desc: { ko: "칩이 받을 준비가 됨", en: "Chip is ready to take it" } },
  { name: "OUT[3:0]", dir: "out", desc: { ko: "출력 4비트", en: "4-bit output" } },
  { name: "OUT_VALID", dir: "out", desc: { ko: "출력이 유효함", en: "Output is valid" } },
];

export const verificationFlow: Text[] = [
  { ko: "Python 정답 모델", en: "Python reference model" },
  { ko: "RTL 시뮬레이션", en: "RTL simulation" },
  { ko: "합성", en: "Synthesis" },
  { ko: "배치배선", en: "Place & route" },
  { ko: "DRC · LVS · PEX", en: "DRC · LVS · PEX" },
  { ko: "GDS", en: "GDS" },
];

export const relatedActivity = {
  date: "2026-11-27",
  title: { ko: "대한전자공학회 추계학술대회 MyChip 포스터 발표", en: "MyChip poster at the IEIE Fall Conference" },
  topic: { ko: "0.5 μm CMOS 기반 6변수 QUBO 확률연산 마이크로타일", en: "A 0.5 μm CMOS probabilistic-computing microtile for 6-variable QUBO" },
  note: {
    ko: "이 발표는 위 6개 시험 칩 프로젝트와는 별개의 연구입니다.",
    en: "This poster is a separate piece of research from the six test chips above.",
  },
};
