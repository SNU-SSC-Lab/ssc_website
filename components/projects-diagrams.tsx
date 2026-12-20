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
