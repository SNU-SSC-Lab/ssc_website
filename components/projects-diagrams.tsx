import type { Locale } from "@/lib/site-data";

// The two figures of the projects page, redrawn from circuit-integration's README (its "한눈에 보기" board
// diagram and "한 칩을 검사하는 순서") in the site's drawing style: one ink, 1px lines, dot-ended leaders, no fills.
// Internal operations (server names, the sandbox, CI plumbing, the contract files) are left out on purpose.
// Connections that are not decided yet are dashed and say so.

type Two = [string, string];
const pick = (locale: Locale, ko: string, en: string) => (locale === "ko" ? ko : en);

function Box({ x, y, w, h, title, sub, strong = false }: { x: number; y: number; w: number; h: number; title: string; sub?: string; strong?: boolean }) {
  const cx = x + w / 2;
  return <g>
    <rect className={strong ? "pj-svg__box pj-svg__box--strong" : "pj-svg__box"} x={x} y={y} width={w} height={h} />
    <text className="pj-svg__title" x={cx} y={sub ? y + h / 2 - 3 : y + h / 2 + 5} textAnchor="middle">{title}</text>
    {sub && <text className="pj-svg__sub" x={cx} y={y + h / 2 + 15} textAnchor="middle">{sub}</text>}
  </g>;
}

const Dot = ({ x, y }: { x: number; y: number }) => <circle className="pj-svg__dot" cx={x} cy={y} r={3} />;

/** Fig. — the board after the chips come back: the FPGA tester drives every digital chip over the same 13 pins. */
export function BoardDiagram({ locale, id }: { locale: Locale; id: string }) {
  const t = (ko: string, en: string) => pick(locale, ko, en);
  const vcore: { y: number; title: string; sub: string }[] = [
    { y: 112, title: "Census8", sub: t("9바이트 → 1바이트", "9 bytes → 1 byte") },
    { y: 184, title: "Match4", sub: t("5바이트 → 1바이트", "5 bytes → 1 byte") },
    { y: 256, title: "Ternary8 · 3-A", sub: t("10바이트 → 2바이트", "10 bytes → 2 bytes") },
    { y: 328, title: "Ternary8 · 3-B", sub: t("10바이트 → 2바이트", "10 bytes → 2 bytes") },
  ];
  const bh = 56, busX = 262;
  return <svg className="pj-svg" viewBox="0 0 960 440" role="img" aria-labelledby={`${id}-t ${id}-d`}>
    <title id={`${id}-t`}>{t("보드 연결", "Board connections")}</title>
    <desc id={`${id}-d`}>{t(
      "FPGA 시험기가 공통 13핀으로 디지털 칩 네 개(Census8, Match4, Ternary8 3-A·3-B)와 연결된다. Census8에서 Match4로 바로 잇는 연결과 BGR 출력을 LDO 기준 입력으로 쓰는 연결은 아직 정하지 않았다.",
      "An FPGA tester connects to four digital chips (Census8, Match4, Ternary8 3-A and 3-B) over the same 13 pins. Whether Census8 feeds Match4 directly, and whether the BGR output feeds the LDO reference input, is not decided yet.",
    )}</desc>

    <rect className="pj-svg__frame" x={8} y={24} width={944} height={408} />
    <text className="pj-svg__label" x={24} y={48}>{t("보드 · 실물 칩 수령 후", "BOARD · AFTER THE CHIPS ARRIVE")}</text>

    <Box x={28} y={190} w={160} h={84} title={t("FPGA 시험기", "FPGA tester")} sub={t("칩 구동 · 결과 확인", "drives and checks")} strong />

    {/* the common 13-pin bus */}
    <path className="pj-svg__line" d={`M188 232 H${busX} M${busX} ${vcore[0].y + bh / 2} V${vcore[3].y + bh / 2}`} />
    {vcore.map(({ y }) => <g key={y}><path className="pj-svg__line" d={`M${busX} ${y + bh / 2} H330`} /><Dot x={330} y={y + bh / 2} /></g>)}
    <Dot x={188} y={232} />
    <text className="pj-svg__note" x={busX - 8} y={222} textAnchor="end">{t("공통 13핀", "13 pins")}</text>

    <rect className="pj-svg__group" x={290} y={70} width={370} height={344} />
    <text className="pj-svg__label" x={304} y={94}>{t("V-CORE · 디지털", "V-CORE · DIGITAL")}</text>
    {vcore.map(({ y, title, sub }) => <Box key={title} x={330} y={y} w={210} h={bh} title={title} sub={sub} />)}

    {/* Census8 → Match4: direct feed or relayed by the FPGA, not decided */}
    <path className="pj-svg__line pj-svg__line--open" d={`M540 ${vcore[0].y + bh / 2} H566 V${vcore[1].y + bh / 2} H546`} markerEnd={`url(#${id}-arrow)`} />
    <text className="pj-svg__note" x={574} y={vcore[0].y + 66}>{t("직결 또는", "direct or")}</text>
    <text className="pj-svg__note" x={574} y={vcore[0].y + 82}>{t("FPGA 중계", "via FPGA")}</text>
    <text className="pj-svg__open" x={574} y={vcore[0].y + 98}>{t("미정", "OPEN")}</text>

    <rect className="pj-svg__group" x={690} y={70} width={244} height={344} />
    <text className="pj-svg__label" x={704} y={94}>{t("P-CORE · 아날로그", "P-CORE · ANALOG")}</text>
    <Box x={724} y={124} w={176} h={72} title="BGR" sub={t("기준전압 ≈ 1.2 V", "reference ≈ 1.2 V")} />
    <Box x={724} y={300} w={176} h={72} title="LDO" sub={t("2.4 V · 0–5 mA", "2.4 V · 0–5 mA")} />
    <path className="pj-svg__line pj-svg__line--open" d="M812 196 V292" markerEnd={`url(#${id}-arrow)`} />
    <text className="pj-svg__note" x={822} y={238}>{t("기준 입력으로", "as its")}</text>
    <text className="pj-svg__note" x={822} y={254}>{t("쓸지", "reference")}</text>
    <text className="pj-svg__open" x={822} y={270}>{t("검토 중", "UNDER REVIEW")}</text>

    <defs>
      <marker id={`${id}-arrow`} viewBox="0 0 8 8" refX={7} refY={4} markerWidth={8} markerHeight={8} orient="auto-start-reverse">
        <path className="pj-svg__head" d="M0 0 L8 4 L0 8 z" />
      </marker>
    </defs>
  </svg>;
}

/** Fig. — the order one digital chip is checked in, every night, against the shared reference. */
export function CheckOrderDiagram({ locale, id }: { locale: Locale; id: string }) {
  const steps: { n: string; title: Two; sub: Two }[] = locale === "ko"
    ? [
      { n: "1", title: ["설계", "불러오기"], sub: ["팀이 쓴", "RTL 코드"] },
      { n: "2", title: ["포트", "대조"], sub: ["이름·방향·폭이", "약속과 같은지"] },
      { n: "3", title: ["코드", "정적 검사"], sub: ["실행 없이", "경고 확인"] },
      { n: "4", title: ["핀 수준", "시뮬레이션"], sub: ["정답 모델과", "비트 단위 비교"] },
      { n: "5", title: ["보드 조건", "검사"], sub: ["합성 · 게이트 수준", "10 MHz 타이밍"] },
      { n: "6", title: ["검사기", "자체 검사"], sub: ["버그를 심은 사본을", "잡아내는지"] },
      { n: "→", title: ["결과", "보고"], sub: ["통과 · 실패", "· 경고"] },
    ]
    : [
      { n: "1", title: ["Load", "the design"], sub: ["the team's", "RTL code"] },
      { n: "2", title: ["Check", "the ports"], sub: ["names, directions,", "widths as agreed"] },
      { n: "3", title: ["Static", "checks"], sub: ["warnings without", "running it"] },
      { n: "4", title: ["Pin-level", "simulation"], sub: ["bit for bit against", "the reference"] },
      { n: "5", title: ["Board", "conditions"], sub: ["synthesis, gate", "level, 10 MHz"] },
      { n: "6", title: ["Test the", "checker"], sub: ["must catch copies", "with planted bugs"] },
      { n: "→", title: ["Report", ""], sub: ["pass · fail", "· warning"] },
    ];
  const w = 126, gap = 20, top = 34, h = 150;
  return <svg className="pj-svg" viewBox="0 0 1004 210" role="img" aria-labelledby={`${id}-t ${id}-d`}>
    <title id={`${id}-t`}>{pick(locale, "칩 하나를 검사하는 순서", "The order a chip is checked in")}</title>
    <desc id={`${id}-d`}>{steps.map((s) => `${s.n}. ${s.title.join(" ")}: ${s.sub.join(" ")}`).join(" ")}</desc>
    {steps.map((s, i) => {
      const x = 1 + i * (w + gap), cx = x + w / 2, last = i === steps.length - 1;
      return <g key={s.n + s.title[0]}>
        <rect className={last ? "pj-svg__box pj-svg__box--strong" : "pj-svg__box"} x={x} y={top} width={w} height={h} />
        <text className="pj-svg__label" x={x + 12} y={top + 24}>{last ? "OUT" : `0${s.n}`}</text>
        <text className="pj-svg__title" x={cx} y={top + 66} textAnchor="middle">{s.title[0]}</text>
        <text className="pj-svg__title" x={cx} y={top + 86} textAnchor="middle">{s.title[1]}</text>
        <text className="pj-svg__sub" x={cx} y={top + 116} textAnchor="middle">{s.sub[0]}</text>
        <text className="pj-svg__sub" x={cx} y={top + 132} textAnchor="middle">{s.sub[1]}</text>
        {!last && <><path className="pj-svg__line" d={`M${x + w} ${top + h / 2} H${x + w + gap - 4}`} markerEnd={`url(#${id}-arrow)`} /></>}
      </g>;
    })}
    <defs>
      <marker id={`${id}-arrow`} viewBox="0 0 8 8" refX={7} refY={4} markerWidth={8} markerHeight={8} orient="auto">
        <path className="pj-svg__head" d="M0 0 L8 4 L0 8 z" />
      </marker>
    </defs>
  </svg>;
}

// ── One block diagram per chip card ───────────────────────────────────────────────────────────────────────────
// Drawn from each team's RTL module structure (digital) or circuit netlist (LDO); the BGR repository holds no
// schematic, so its figure is conceptual, from the LVS device mix and the specification (the caption says so).
// Blocks only: no cells, no transistor sizes, no process-kit device names.

type Label = { ko: string; en: string };
type CardBlock = { x: number; y: number; w?: number; h?: number; title: Label; sub?: [Label, Label?] };
type CardWire = { d: string; label?: Label; lx?: number; ly?: number; anchor?: "start" | "middle" | "end"; arrow?: boolean };
type CardPort = { x: number; y: number; text: Label; anchor?: "start" | "middle" | "end" };
type CardSpec = {
  h: number;
  title: Label;
  desc: Label;
  frame?: { x: number; y: number; w: number; h: number; label: Label };
  blocks: CardBlock[];
  wires: CardWire[];
  ports: CardPort[];
  notes?: CardPort[];
};

const L = (ko: string, en: string): Label => ({ ko, en });
const W = 112, H = 56;   // block size; columns at x = 8, 154, 300 in a 420-wide drawing

const CARD_SPECS: Record<string, CardSpec> = {
  census8: {
    h: 252,
    title: L("Census8 블록도", "Census8 block diagram"),
    desc: L(
      "입력 니블을 바이트로 모은 뒤, 첫 바이트는 중심 픽셀 레지스터에 두고, 이어지는 이웃 8바이트를 8비트 비교기 하나로 차례로 비교해 결과 비트를 특징 레지스터에 한 비트씩 밀어 넣고, 완성된 1바이트를 니블 두 개로 내보낸다.",
      "Input nibbles are assembled into bytes; the first byte is held as the centre pixel, the next eight neighbours go one at a time through a single 8-bit comparator, each result bit is shifted into the feature register, and the finished byte leaves as two nibbles.",
    ),
    blocks: [
      { x: 8, y: 40, title: L("니블 → 바이트", "Nibbles → byte"), sub: [L("4비트 두 번", "two 4-bit halves")] },
      { x: 154, y: 40, title: L("중심 픽셀", "Centre pixel"), sub: [L("레지스터 P", "register P")] },
      { x: 154, y: 150, title: L("8비트 비교기", "8-bit comparator"), sub: [L("1개를 8번 재사용", "one, reused 8×")] },
      { x: 300, y: 150, title: L("특징 레지스터", "Feature register"), sub: [L("8비트 · 한 비트씩", "8 bits, one per step")] },
      { x: 300, y: 40, title: L("출력", "Output"), sub: [L("바이트 → 니블 2개", "byte → 2 nibbles")] },
    ],
    wires: [
      { d: "M64 14 V40" },
      { d: "M120 68 H154", label: L("중심", "centre"), lx: 137, ly: 62, anchor: "middle" },
      { d: "M64 96 V178 H154", label: L("이웃 8개", "8 neighbours"), lx: 72, ly: 140 },
      { d: "M210 96 V150", label: L("P", "P"), lx: 218, ly: 128 },
      { d: "M266 178 H300", label: L("1비트", "1 bit"), lx: 283, ly: 172, anchor: "middle" },
      { d: "M356 150 V96", label: L("8비트", "8 bits"), lx: 364, ly: 128 },
      { d: "M356 40 V14" },
    ],
    ports: [{ x: 72, y: 12, text: L("IN[3:0]", "IN[3:0]") }, { x: 364, y: 12, text: L("OUT[3:0]", "OUT[3:0]") }],
    notes: [{ x: 8, y: 238, text: L("제어: 중심 1바이트 → 이웃 8바이트 → 결과 1바이트", "Control: centre byte → 8 neighbour bytes → result byte") }],
  },
  match4: {
    h: 260,
    title: L("Match4 블록도", "Match4 block diagram"),
    desc: L(
      "기준값 L을 레지스터에 두고, 후보 R0–R3이 하나씩 들어올 때마다 L과 XOR해 다른 비트를 표시하고, 8클록 동안 1비트씩 세어 거리를 구한 뒤, 지금까지의 최솟값과 비교해 번호와 동률 여부를 기록하고, 네 후보가 끝나면 결과 1바이트를 내보낸다.",
      "The reference L is held in a register; each candidate R0–R3 is XORed with L to mark differing bits, the bits are counted one per clock over 8 clocks, the distance is compared with the best so far to record its number and any tie, and after four candidates one result byte goes out.",
    ),
    blocks: [
      { x: 8, y: 40, title: L("니블 → 바이트", "Nibbles → byte"), sub: [L("4비트 두 번", "two 4-bit halves")] },
      { x: 154, y: 40, title: L("기준값 L", "Reference L"), sub: [L("레지스터", "register")] },
      { x: 300, y: 40, title: L("XOR", "XOR"), sub: [L("다른 비트 = 1", "differing bits = 1")] },
      { x: 300, y: 150, title: L("비트 세기", "Bit count"), sub: [L("8클록 → 거리", "8 clocks → distance")] },
      { x: 154, y: 150, title: L("최솟값 비교", "Minimum"), sub: [L("번호 · 동률 기록", "keeps number, tie")] },
      { x: 8, y: 150, title: L("출력", "Output"), sub: [L("동률 · 번호 · 거리", "tie · index · cost")] },
    ],
    wires: [
      { d: "M40 14 V40" },
      { d: "M120 68 H154", label: L("L", "L"), lx: 137, ly: 62, anchor: "middle" },
      { d: "M96 40 V26 H356 V40", label: L("후보 R0–R3", "candidates R0–R3"), lx: 226, ly: 20, anchor: "middle" },
      { d: "M266 68 H300", label: L("L", "L"), lx: 283, ly: 62, anchor: "middle" },
      { d: "M356 96 V150", label: L("L ⊕ R", "L ⊕ R"), lx: 364, ly: 128 },
      { d: "M300 178 H266" },
      { d: "M154 178 H120" },
      { d: "M64 206 V232" },
    ],
    ports: [{ x: 48, y: 12, text: L("IN[3:0]", "IN[3:0]") }, { x: 72, y: 246, text: L("OUT[3:0]", "OUT[3:0]") }],
    notes: [{ x: 210, y: 226, text: L("후보 4개마다 반복", "repeated for 4 candidates"), anchor: "middle" }],
  },
  "ternary8-a": {
    h: 352,
    title: L("Ternary8 3-A 블록도", "Ternary8 3-A block diagram"),
    desc: L(
      "가중치 두 바이트는 가중치 레지스터에 들어가 2비트씩 밀려 나오고, 삼진 디코더가 0·+1·−1·불법을 판별한다. 입력 a0–a7은 항 선택기에서 0, +a, −a 가운데 하나가 되어 12비트 덧셈기와 누산 레지스터로 더해지고, 결과와 불법 코드 플래그를 결과 송신기가 니블 네 개로 내보낸다. 제어기가 10바이트의 순서를 센다.",
      "The two weight bytes enter a weight register that shifts out 2 bits per term; a ternary decoder tells 0, +1, −1 or illegal. Each input a0–a7 becomes 0, +a or −a in the term selector, is summed by a 12-bit adder into the accumulator, and the result with the illegal-code flag leaves as four nibbles. A controller counts the 10 bytes.",
    ),
    blocks: [
      { x: 8, y: 40, title: L("니블 수신", "Nibble receiver"), sub: [L("바이트로 조립", "assembles bytes")] },
      { x: 154, y: 40, title: L("가중치 레지스터", "Weight register"), sub: [L("W0·W1, 2비트씩", "W0·W1, 2 bits/term")] },
      { x: 300, y: 40, title: L("삼진 디코더", "Weight decoder"), sub: [L("0 · +1 · −1 · 불법", "0 · +1 · −1 · illegal")] },
      { x: 300, y: 150, title: L("항 선택", "Term select"), sub: [L("0 / +a / −a", "0 / +a / −a")] },
      { x: 154, y: 150, title: L("12비트 덧셈기", "12-bit adder") },
      { x: 8, y: 150, title: L("누산 레지스터", "Accumulator"), sub: [L("12비트", "12 bits")] },
      { x: 8, y: 260, title: L("결과 송신", "Result sender"), sub: [L("2바이트 → 니블 4개", "2 bytes → 4 nibbles")] },
      { x: 154, y: 260, title: L("불법 코드", "Illegal-code"), sub: [L("플래그", "flag")] },
    ],
    wires: [
      { d: "M64 14 V40" },
      { d: "M120 68 H154" },
      { d: "M266 68 H300" },
      { d: "M390 96 V150", label: L("부호", "sign"), lx: 384, ly: 128, anchor: "end" },
      { d: "M48 96 V122 H330 V150", label: L("입력 a0–a7", "inputs a0–a7"), lx: 210, ly: 116, anchor: "middle" },
      { d: "M300 178 H266" },
      { d: "M154 178 H120" },
      { d: "M96 206 V230 H210 V206", label: L("누적", "running sum"), lx: 153, ly: 224, anchor: "middle" },
      { d: "M36 206 V260", label: L("y", "y"), lx: 28, ly: 238, anchor: "end" },
      { d: "M412 68 H416 V274 H266", label: L("불법 코드", "illegal code"), lx: 408, ly: 268, anchor: "end" },
      { d: "M154 288 H120" },
      { d: "M64 316 V334" },
    ],
    ports: [{ x: 72, y: 12, text: L("IN[3:0]", "IN[3:0]") }, { x: 72, y: 346, text: L("OUT[3:0]", "OUT[3:0]") }],
    notes: [
      { x: 290, y: 302, text: L("제어기가 10바이트의", "a controller counts") },
      { x: 290, y: 318, text: L("순서를 셉니다", "the 10 bytes") },
    ],
  },
  "ternary8-b": {
    h: 262,
    title: L("Ternary8 3-B 블록도", "Ternary8 3-B block diagram"),
    desc: L(
      "니블 수신기가 바이트와 그 순서 번호를 내적 코어에 넘긴다. 코어 안에서 가중치 레지스터가 항마다 가중치를 내고, 항 선택기가 입력을 12비트로 늘려 0, +a, −a 가운데 하나를 고르고, 12비트 누산기가 더해 간다. 결과는 불법 코드 플래그와 함께 니블 네 개로 나간다.",
      "The nibble receiver hands each byte and its position to the dot-product core. Inside, the weight register gives each term its weight, the term selector widens the input to 12 bits and picks 0, +a or −a, and a 12-bit accumulator sums them. The result leaves as four nibbles with the illegal-code flag.",
    ),
    frame: { x: 140, y: 22, w: 276, h: 196, label: L("내적 코어", "DOT-PRODUCT CORE") },
    blocks: [
      { x: 8, y: 54, title: L("니블 수신", "Nibble receiver"), sub: [L("바이트 + 순서 번호", "byte + position")] },
      { x: 154, y: 54, title: L("가중치 레지스터", "Weight register"), sub: [L("W0·W1, 항마다", "W0·W1, per term")] },
      { x: 296, y: 54, title: L("항 선택", "Term select"), sub: [L("12비트, 0/+a/−a", "12-bit, 0/+a/−a")] },
      { x: 296, y: 150, title: L("12비트 누산기", "Accumulator"), sub: [L("더해 가며 누적", "12-bit running sum")] },
      { x: 8, y: 150, title: L("결과 송신", "Result sender"), sub: [L("니블 4개 + 불법 플래그", "4 nibbles + flag")] },
    ],
    wires: [
      { d: "M64 14 V54" },
      { d: "M120 82 H154" },
      { d: "M266 82 H296" },
      { d: "M48 110 V128 H326 V110", label: L("입력 a0–a7", "inputs a0–a7"), lx: 210, ly: 122, anchor: "middle" },
      { d: "M380 110 V150" },
      { d: "M296 178 H120", label: L("y[11:0]", "y[11:0]"), lx: 208, ly: 172, anchor: "middle" },
      { d: "M64 206 V236" },
    ],
    ports: [{ x: 72, y: 12, text: L("IN[3:0]", "IN[3:0]") }, { x: 72, y: 250, text: L("OUT[3:0]", "OUT[3:0]") }],
  },
  bgr: {
    h: 262,
    title: L("BGR 개념 블록도", "BGR conceptual block diagram"),
    desc: L(
      "EN으로 켜는 기동 회로가 코어를 깨운다. 코어에서는 바이폴라 소자의 전압(온도가 오르면 줄어듦)과, 두 전압의 차를 저항에 걸어 만든 성분(온도가 오르면 늘어남)을 증폭·피드백 회로가 알맞은 비율로 더해 약 1.2 V의 VREF를 낸다. 회로도가 저장소에 없어 블록 수준으로만 그렸다.",
      "A start-up circuit switched by EN wakes the core. There, an amplifier with feedback adds a bipolar device's voltage (falls with temperature) and a component made by putting the difference of two such voltages across a resistor (rises with temperature) in the right ratio, giving VREF of about 1.2 V. No schematic is in the repository, so this is block level only.",
    ),
    frame: { x: 140, y: 22, w: 276, h: 190, label: L("밴드갭 코어", "BANDGAP CORE") },
    blocks: [
      { x: 8, y: 54, title: L("기동 · 켜기", "Start-up"), sub: [L("0 V에 멈추지 않게", "never stuck at 0 V")] },
      { x: 154, y: 54, w: 116, title: L("바이폴라 소자", "Bipolar devices"), sub: [L("온도↑ → 전압↓", "T↑ → voltage↓")] },
      { x: 154, y: 144, w: 116, title: L("저항 · 전압 차", "Resistor · ΔV"), sub: [L("온도↑ → 성분↑", "T↑ → component↑")] },
      { x: 296, y: 98, title: L("증폭 · 피드백", "Amplifier"), sub: [L("두 성분을 비율대로", "feedback, adds both")] },
    ],
    wires: [
      { d: "M64 14 V54" },
      { d: "M120 82 H154", label: L("켜기", "on"), lx: 137, ly: 76, anchor: "middle" },
      { d: "M212 110 V144", label: L("두 전압의 차", "difference"), lx: 220, ly: 132 },
      { d: "M270 82 H283 V116 H296" },
      { d: "M270 172 H283 V136 H296" },
      { d: "M352 154 V236" },
    ],
    ports: [{ x: 72, y: 12, text: L("EN", "EN") }, { x: 344, y: 250, text: L("VREF ≈ 1.2 V", "VREF ≈ 1.2 V"), anchor: "end" }],
  },
  ldo: {
    h: 262,
    title: L("LDO 블록도", "LDO block diagram"),
    desc: L(
      "오차 증폭기가 기준전압 VREF와, 출력 VOUT을 저항으로 절반 나눈 VFB를 비교해 통과 트랜지스터의 게이트를 조절한다. 통과 트랜지스터는 VIN에서 VOUT으로 전류를 흘리며, 피드백 덕분에 VOUT은 VREF의 두 배인 약 2.4 V로 유지된다. EN으로 바이어스 전류를 켜고 끈다.",
      "The error amplifier compares the reference VREF with VFB, half of VOUT through a resistor divider, and drives the gate of the pass transistor. The pass transistor feeds current from VIN to VOUT, and the feedback holds VOUT at twice VREF, about 2.4 V. EN turns the bias current on and off.",
    ),
    blocks: [
      { x: 150, y: 100, w: 120, h: 60, title: L("오차 증폭기", "Error amplifier"), sub: [L("VFB와 VREF 비교", "compares VFB, VREF")] },
      { x: 300, y: 34, title: L("통과 트랜지스터", "Pass transistor"), sub: [L("VIN → VOUT", "VIN → VOUT")] },
      { x: 300, y: 172, title: L("저항 분압 1:1", "1:1 divider"), sub: [L("VOUT의 절반", "half of VOUT")] },
      { x: 8, y: 184, title: L("바이어스 전류", "Bias current"), sub: [L("EN으로 켜고 끔", "switched by EN")] },
    ],
    wires: [
      { d: "M40 130 H150" },
      { d: "M270 130 H284 V62 H300", label: L("게이트", "gate"), lx: 278, ly: 96, anchor: "end" },
      { d: "M356 14 V34" },
      { d: "M356 90 V172" },
      { d: "M356 132 H412", arrow: false },
      { d: "M300 200 H210 V160", label: L("VFB", "VFB"), lx: 218, ly: 186 },
      { d: "M120 212 H180 V160" },
      { d: "M64 160 V184" },
    ],
    ports: [
      { x: 8, y: 134, text: L("VREF", "VREF") },
      { x: 364, y: 12, text: L("VIN", "VIN") },
      { x: 416, y: 124, text: L("VOUT", "VOUT"), anchor: "end" },
      { x: 72, y: 156, text: L("EN", "EN") },
    ],
    notes: [{ x: 8, y: 40, text: L("VOUT = 2 × VREF ≈ 2.4 V", "VOUT = 2 × VREF ≈ 2.4 V") }],
  },
};

export const CARD_DIAGRAM_IDS = Object.keys(CARD_SPECS);

/** The block diagram on one chip card, or null for an id without one. */
export function CardDiagram({ locale, id }: { locale: Locale; id: string }) {
  const spec = CARD_SPECS[id];
  if (!spec) return null;
  const tx = (l: Label) => l[locale];
  const svgId = `pj-card-${id}`;
  return <svg className="pj-svg pj-svg--card" viewBox={`0 0 420 ${spec.h}`} role="img" aria-labelledby={`${svgId}-t ${svgId}-d`}>
    <title id={`${svgId}-t`}>{tx(spec.title)}</title>
    <desc id={`${svgId}-d`}>{tx(spec.desc)}</desc>
    <defs>
      <marker id={`${svgId}-arrow`} viewBox="0 0 8 8" refX={7} refY={4} markerWidth={7} markerHeight={7} orient="auto">
        <path className="pj-svg__head" d="M0 0 L8 4 L0 8 z" />
      </marker>
    </defs>
    {spec.frame && <>
      <rect className="pj-svg__group" x={spec.frame.x} y={spec.frame.y} width={spec.frame.w} height={spec.frame.h} />
      <text className="pj-svg__label" x={spec.frame.x + 10} y={spec.frame.y + 18}>{tx(spec.frame.label)}</text>
    </>}
    {spec.wires.map((w, i) => <g key={i}>
      <path className="pj-svg__line" d={w.d} markerEnd={w.arrow === false ? undefined : `url(#${svgId}-arrow)`} />
      {w.label && <text className="pj-svg__note" x={w.lx} y={w.ly} textAnchor={w.anchor ?? "start"}>{tx(w.label)}</text>}
    </g>)}
    {spec.blocks.map((b, i) => {
      const w = b.w ?? W, h = b.h ?? H, cx = b.x + w / 2, sub = b.sub?.filter(Boolean) as Label[] | undefined;
      return <g key={i}>
        <rect className="pj-svg__box" x={b.x} y={b.y} width={w} height={h} />
        <text className="pj-svg__title" x={cx} y={sub?.length ? b.y + h / 2 - 3 : b.y + h / 2 + 5} textAnchor="middle">{tx(b.title)}</text>
        {sub?.[0] && <text className="pj-svg__sub" x={cx} y={b.y + h / 2 + 15} textAnchor="middle">{tx(sub[0])}</text>}
      </g>;
    })}
    {spec.ports.map((p, i) => <text key={i} className="pj-svg__port" x={p.x} y={p.y} textAnchor={p.anchor ?? "start"}>{tx(p.text)}</text>)}
    {spec.notes?.map((n, i) => <text key={i} className="pj-svg__note" x={n.x} y={n.y} textAnchor={n.anchor ?? "start"}>{tx(n.text)}</text>)}
  </svg>;
}
