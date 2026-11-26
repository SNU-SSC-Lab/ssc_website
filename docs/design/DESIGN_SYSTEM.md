# SSC Design System — "Silicon Section"

- 상태: 2026-11-26 채택(저장소 책임자). 코드: `app/design-system.css` (토큰·공통 규칙의 원본), `lib/fonts.ts`
- 기준: 저장소 책임자가 디자인한 SSC 후드 집업 — 따뜻한 종이색 위 남색 잉크 한 가지, 얇은 기술 선화(칩 단면 아이소메트릭), 끝이 점인 지시선, `06 / SILICON SECTION` 같은 넓은 자간 라벨
- 하지 않는 것: 그라디언트, 발광·구체(orb), 흐림(blur), 그림자, 알약형, hover로 떠오르기, 스크롤 페이드업, 떠다니는 애니메이션

## 1. 색

| 토큰 | 라이트 | 다크(청사진) | 쓰임 |
| --- | --- | --- | --- |
| `--ink` | `#1b2d52` (후드 남색) | `#ece7df` | 글자, 선, primary 채움 |
| `--ink-strong` | `#102448` (후드 앞면 로고) | `#fffaf2` | hover 등 한 단계 진하게 |
| `--paper` | `#f4f1ec` | `#0f1d38` | 바탕, primary 위 글자 |
| `--surface` | `#faf8f4` | `#13244a` | 카드 |
| `--muted` | `#5d6478` | `#a3abbd` | 보조 글자 |
| `--line` / `--line-strong` | ink 18% / 45% | ink 22% / 50% | 1px 선 |
| `--signal` | `#c2410c` | `#f08a4b` | **상태에만**: 오류, 포커스, "오늘", 이벤트 태그 |
| `--band` / `--on-band` | `#1b2d52` / `#f4f1ec` | `#18305a` / `#ece7df` | 잉크 띠(히어로·푸터): 평평한 단색, 그라디언트 금지 |

- 후드 이미지에서 잰 값: 잉크 `#1b2d52`(뒷면 그림 평균), `#102448`(앞면 로고), 배경 `#d4cfcf`.
- 옛 이름 `--blue`, `--cyan`, `--nav`는 위 토큰으로 연결돼 있다. 새 코드는 쓰지 않는다.

## 2. 글꼴

| 역할 | 글꼴 | 예 |
| --- | --- | --- |
| 본문·제목 (`--font-sans`) | Pretendard Variable (OFL, `pretendard` 패키지) | 제목 600, 자간 -0.03em |
| 라벨·번호·사양 (`--font-label`) | IBM Plex Mono (OFL, `next/font/google`) | `02 / PROGRAMS`, `ssc07`, `16 CPU` |

- 한국어는 단어 중간에서 줄을 바꾸지 않는다(`:lang(ko) { word-break: keep-all }`).

## 3. 라벨

- 형식 `NN / NAME` (후드 `06 / SILICON SECTION`): 고정폭, 12px, 500, 자간 0.14em, 대문자. 클래스 `.kicker` = `.eyebrow`.
- 번호는 한 페이지 안에서 빠짐없이 이어진다(조건부 섹션이 있으면 렌더링 순서로 계산).

## 4. 모양

- 모서리 0. 예외: Google 로그인 버튼(브랜드 규칙), 지시선 끝의 점.
- 선 1px(`--line`), 그림자 없음.
- 버튼 두 가지: **primary** = `--ink` 채움 + `--paper` 글자(두 테마 공통), **secondary** = 1px `--ink` 선. 잉크 띠 위에서는 반대(`--on-band` 채움).
- 필터·태그: 각진 1px 선, 고정폭 대문자. 선택됨 = ink 채움.
- hover: 링크인 카드만 테두리가 `--ink`로. 떠오름·그림자 없음. 링크가 아닌 카드는 hover 표시 없음.
- 포커스: `2px solid var(--signal)`, offset 3px (잉크 띠 위는 `--on-band`).

## 5. 장식

- 잉크 띠의 배경은 다이 타일 격자(`--on-band-line`, 48px), 흐려지는 마스크 없음.
- 선 장식은 곧은 지시선 + 점(후드의 주석선). 각도를 흩뿌리지 않는다.
- 큰 번호는 외곽선만(`-webkit-text-stroke`)으로, 도면처럼.
- 수달 마스코트는 남긴다(정지 상태).

## 6. 남은 일

- 후드 원본(로고·칩 단면 SVG)을 받으면: 헤더 로고, 파비콘, 홈 히어로 그림을 교체.
- 문구: "∞ POSSIBILITIES", "함께" 반복 같은 상투적 카피를 구체적인 사실로 다시 쓰기.
- 한국어 화면의 영어 UI 라벨(필터 ALL/STUDY, 월 SEP, 푸터) 번역 여부 결정.
- `globals.css`의 옛 규칙 정리(지금은 `design-system.css`가 덮어씀).
