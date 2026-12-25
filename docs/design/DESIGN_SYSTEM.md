# SSC 디자인 시스템 v2: "Silicon Section"

- 상태: 2026-12-25 개정. 2026-11-26에 채택한 v1을 대체한다.
- 원본: 값은 [`app/design-system.css`](../../app/design-system.css), 글꼴은 [`lib/fonts.ts`](../../lib/fonts.ts), 규칙은 이 문서.
- 검사: `npm run check:design` (PR마다 GitHub Actions에서도 실행)

## 1. 한눈에 보기

1. **컨셉은 하나, 반도체 데이터시트.** 남색 잉크 하나, 1px 선, 각진 모서리, `2.1 / PROGRAMS` 같은 번호 라벨. 출발점은 SSC 후드 집업의 칩 단면 선화다.
2. **모드는 둘.** 랜딩은 **Stage**, 나머지 모든 페이지는 **Sheet**.
3. **색은 역할로 쓴다.** 색상값을 직접 적지 않고 토큰을 쓴다.
4. **글자 크기 9단계, 간격 8단계.** 임의의 값을 만들지 않는다.
5. **내부 페이지의 틀은 하나.** 카드보다 행과 표가 먼저다.
6. **움직임은 띄우지 않고 그린다.** 선이 그어지고 신호가 흐른다.
7. **새로 벗어나는 것만 막는다.** 기존 위반은 기준선에 기록하고 페이지별로 줄인다(§11).

## 2. 모드: Stage와 Sheet

| | Stage | Sheet |
| --- | --- | --- |
| 어디 | 랜딩(`/ko`, `/en`)과 페이지 사이의 칩 비행 | 나머지 모든 페이지 |
| 역할 | 첫인상, 칩 안으로 들어가는 경험 | 읽고 찾는 문서 |
| 바탕 | 어두운 무대 `--lp-stage` + 3D 칩 | 종이색 `--paper` + 24/120px 도면 격자 |
| 글꼴 | Michroma(영문 슬로건), Oxanium(숫자·라벨), Pretendard | Pretendard, IBM Plex Mono |
| 테마 | 항상 어두운 한 가지 | 라이트 / 다크(청사진) |
| 그라디언트·글로우·blur | 칩과 글의 가독성을 위해 허용 | 금지. 1px 선·격자·빗금을 그리는 용도만 허용 |
| 반복 애니메이션 | 칩의 전류·웨이퍼 광택처럼 소재에 붙은 것만 | 금지 |
| 그림자 | 쓰지 않음 | 금지 |
| 코드 | `components/chip/**`, `app/chip.css`, `components/home-page.tsx` | 나머지 |

- **두 모드가 공유하는 것**: 남색·종이색·노란 신호색, 번호 라벨, 각진 버튼, 1px 선, 메뉴와 푸터, 한국어 줄바꿈.
- **Stage 표현을 Sheet로 가져오지 않는다.** `--lp-*`, `--chip-signal`, `--font-slogan`, `--font-tech`는 랜딩 전용이다.
- `app/chip.css`에는 메뉴, 칩 위치 바(`.chip-bar`), 소식(`.rev-*`)의 Sheet 스타일도 들어 있다. 이 부분은 파일이 Stage로 분류돼 그림자 등이 자동으로 걸리지 않으므로 리뷰에서 확인한다.

## 3. 색

| 토큰 | 라이트 | 다크 | 쓰임 |
| --- | --- | --- | --- |
| `--ink` | `#1b2d52` | `#eef0f2` | 글자, 선, 주 버튼 채움 |
| `--ink-strong` | `#102448` | `#ffffff` | hover 등 한 단계 진하게 |
| `--paper` | `#f3f4f2` | `#21365f` | 바탕, 주 버튼의 글자 |
| `--surface` | `#fbfcfb` | `#2a4170` | 바탕과 구분되는 면(카드, 표, 입력) |
| `--muted` | `#5d6478` | `#b6bfd0` | 보조 글자 |
| `--line` | ink 32% | ink 30% | 내용 구분선 |
| `--line-strong` | ink 58% | ink 58% | 버튼·입력·필터의 테두리 |
| `--signal` | `#8a6200` | `#f2c14a` | 상태: 오류, 포커스, 오늘. 강조는 한 화면에 한 곳 |
| `--band` / `--on-band` | `#1b2d52` / `#f3f4f2` | `#162a4f` / `#eef0f2` | 남색 띠(인용, 모집, 푸터)와 그 위 글자 |

- 남색 띠의 보조 글자는 `--on-band-muted`, 선은 `--on-band-line`.
- 바탕 대비: 라이트 ink 12.3 / muted 5.3 / signal 5.0, 다크 ink 10.5 / muted 6.5 / signal 7.1 (모두 4.5 이상).
- 농도가 필요하면 새 색을 만들지 말고 `color-mix(in srgb, var(--ink) 6%, transparent)`처럼 토큰에서 만든다.
- **폐기 예정**: `--blue`, `--cyan`은 `--ink`로, `--nav`는 `--paper`로 바꾼다.
- 예외: Google 로그인 버튼은 Google의 브랜드 규칙을 따른다.

## 4. 글꼴과 크기

| 역할 | 토큰 | 글꼴 |
| --- | --- | --- |
| 제목·본문 | `--font-sans` | Pretendard Variable. 제목 600 |
| 번호·라벨·사양 | `--font-label` | IBM Plex Mono 500 |

| 토큰 | 크기 | 쓰임 |
| --- | --- | --- |
| `--fs-h1` | 38~67px | 페이지 제목, 페이지에 하나 |
| `--fs-num` | 38~61px | 큰 숫자 하나 (예: D-12) |
| `--fs-h2` | 30~46px | 섹션 제목 |
| `--fs-h3` | 20~26px | 항목 제목 |
| `--fs-lead` | 17px | 페이지 제목 아래 설명 |
| `--fs-body` | 16px | 본문 |
| `--fs-sm` | 14px | 캡션, 표 |
| `--fs-label` | 12px | 번호 라벨, 필터, 태그 |
| `--fs-micro` | 11px | 단위, 그림 번호. 이보다 작은 글자는 쓰지 않는다 |

- 자간: 제목 `--ls-head`, 고정폭 라벨 `--ls-label`. 본문은 조절하지 않는다. 행간: 제목 1.08, 본문 1.7.
- **Plex Mono에는 한글이 없다.** 라벨에 한국어가 들어가면 `html[lang="ko"]`에서 `--font-sans`로 바꾸고 자간을 `.02em`~`.04em`로 좁힌다.
- 한국어는 단어 중간에서 줄을 바꾸지 않는다(`word-break: keep-all`, 전역 적용).

## 5. 간격과 화면 너비

| 토큰 | `--sp-1` | `--sp-2` | `--sp-3` | `--sp-4` | `--sp-5` | `--sp-6` | `--sp-7` | `--sp-8` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| px | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 72 |

- 섹션 위아래 여백은 `--section-y` (56~112px).
- 내용 너비는 `.container` (최대 1200px, 좌우 24px 이상).
- 분기점은 셋: `1000px` 메뉴 접힘, `900px` 여러 단이 한 단으로, `560px` 휴대폰. `max-width`로 쓰고, 반대쪽이 필요하면 `min-width: 1001 / 901 / 561px`. 랜딩의 칩 전환만 899/900을 쓴다.

## 6. 내부 페이지의 틀

```text
SiteHeader            메뉴
└ ChipPageBar         이 페이지가 칩의 어디인지 (lib/chip/targets.mjs에 등록하면 자동)
main
├ .ds-head            번호 라벨 → h1 → 설명 | 오른쪽에 스펙 표(.ds-spec)
├ .ds-section         n.1 / 이름 → h2 → 내용
├ .ds-section         n.2 / ...
└ RecruitmentCta      선택
SiteFooter
```

```tsx
<section className="ds-head" aria-labelledby="page-title"><div className="container">
  <p className="eyebrow">8 / PAGE NAME</p>
  <div className="ds-head__grid">
    <div><h1 id="page-title">제목</h1><p className="ds-head__lead">설명</p></div>
    <dl className="ds-spec"><div><dt>KEY</dt><dd>값</dd></div></dl>
  </div>
</div></section>
```

실제 예: [`components/about-page.tsx`](../../components/about-page.tsx)

**번호는 페이지의 주소다.** 바꾸지 않고, 새 페이지는 다음 번호를 받는다.

| 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- |
| 소개 | 프로그램 | 일정 | 갤러리 | 소식 | 연락 | 멤버 |

- 섹션은 `2.1`, 항목은 `2.1.3`, 그림은 `Fig. 2.1`. 한 페이지 안에서 빠짐없이 이어진다.
- 프로그램은 목록 순서대로 `2.1`~`2.5`. 칩 설계는 `2.2`, 그 안의 프로젝트는 `2.2.1`(MyChip)부터 이어진다. 예전의 독립 페이지 번호 8은 비었다.
- 서버 포털은 부원용 도구라 번호 없이 `SERVER PORTAL`로 쓴다.

## 7. 컴포넌트

새로 만들기 전에 여기서 찾는다.

| 이름 | 클래스 | 쓸 때 | 하지 말 것 | 예 |
| --- | --- | --- | --- | --- |
| 번호 라벨 | `.eyebrow` (`.kicker`는 같은 모양의 옛 이름) | 모든 페이지·섹션의 시작 | 장식용으로 반복 | `about-page.tsx` |
| 스펙 표 | `.ds-spec` | 페이지 머리의 핵심 사실 3~5개 | 문장 넣기 | `members-page.tsx` |
| 번호 행 | `.ds-rows` | 특징·과정 목록 | 같은 내용을 카드 격자로 | `about-page.tsx` |
| 핀 표 | `.ds-pins` | 이름과 값, 동작 한 개 | 긴 설명 | `section-pages.tsx` |
| 명단 | `.ds-roster` | 사람 목록 | 사진 카드 | `members-page.tsx` |
| 링크 행 | `.prog-row` | 상세 페이지로 가는 목록 | 링크가 아닌 항목 | `related-programs.tsx` |
| 그림 | `.ds-figs` | 사진과 `Fig. n.m` 캡션 | 사진 위에 글 겹치기 | `program-detail-page.tsx` |
| 큰 문장 | `.ds-big`, `.ds-quote` | 섹션의 핵심 한 문장. `.ds-quote`는 남색 띠 위 | 여러 문단 | `projects-page.tsx` |
| 주 버튼 | `.cta` + `--solid`(띠·랜딩 위), `.button--primary`(종이 위) | 화면의 주된 행동 하나 | 한 화면에 여러 개 | `home-page.tsx` |
| 보조 버튼 | `.cta--line`(랜딩), `.cta--ghost`(띠), `.button`(종이) | 그 밖의 행동 | 알약형, 그림자 | `home-page.tsx` |
| 필터 | `.filter-row`, `.notice-filter` | 목록 거르기. 선택됨 = 잉크 채움 | 색으로만 구분 | `section-pages.tsx` |
| 태그 | `.notice-tag` | 종류 표시 | 누를 수 있는 것처럼 보이기 | `section-pages.tsx` |
| 검색 | `.search-field` | 목록 검색 | 이름(`aria-label`) 빠뜨리기 | `section-pages.tsx` |
| 카드 | `.pj-card` | 그림·표·단계가 한 묶음일 때만 | 짧은 글을 카드로 감싸기 | `projects-page.tsx` |
| 표·폼 | `portal.module.css`의 `.table`, `.search`, `.badge` | 포털과 관리 화면 | 세로 줄무늬, 둥근 입력창 | `member-admin.tsx` |
| 모달 | `.modal-backdrop`, `.gallery-modal` | 사진 크게 보기 | 본문 내용을 숨기기 | `section-pages.tsx` |
| 빈 상태 | `.empty-state` | 결과나 자료가 없을 때 한 문장 | 빈 화면 그대로 두기 | `schedule-page.tsx` |

- 모서리는 0. 점과 핀만 `50%`.
- 링크인 것만 hover에 반응한다. 아래 선이 왼쪽에서 오른쪽으로 그려진다.
- 사진이 아직 없으면 점선 틀과 "사진 준비 중"을 쓴다. 관계없는 이미지로 채우지 않는다.

## 8. 움직임

곡선은 `--ease` 하나, 시간은 셋: 조작 `--t-ui`(0.16초), 선 `--t-trace`(0.28초), 등장 `--t-enter`(0.5초).

**Sheet**

| 움직임 | 언제 | 어떻게 |
| --- | --- | --- |
| 지시선 그리기 | 섹션이 화면에 들어올 때 한 번 | 라벨 앞 선이 그려지고 내용이 투명도로 나타난다 (`data-reveal`) |
| 신호 흐름 | 링크의 hover·포커스 | 아래 선이 왼쪽에서 오른쪽으로 |
| 펼침 | 메뉴, FAQ | 위에서 아래로, 튕김 없음 |
| 읽는 만큼 밝아짐 | 소개의 선언문 | 스크롤에 따라 단어가 진해진다 (`ScrollWords`) |
| 사진 | hover | 최대 1.03배 |

**Stage**

| 움직임 | 어떻게 |
| --- | --- |
| 첫 등장 | 칩·글꼴·로고가 준비된 뒤 칩은 서서히, 슬로건은 가려진 줄에서 내려온다 |
| 장면 전환 | 데스크톱은 휠 한 번에 한 장면(`--scene-ms`), 휴대폰은 자유 스크롤 |
| 칩 비행 | 랜딩에서 페이지로 갈 때 그 페이지의 블록으로 날아가 펼쳐진다 |
| 전류·광택 | 칩과 웨이퍼에만. 화면 밖이거나 탭이 숨으면 멈춘다 |

세부 구현과 성능 규칙은 [CHIP_STAGE.md](CHIP_STAGE.md)에 있다.

- 금지: 떠오르며 나타나기(Sheet), 떠다니기, 튕김, 의미 없는 시차 스크롤.
- '동작 줄이기'가 켜져 있으면 움직임 없이 처음부터 모든 내용이 보인다. JS로 만든 움직임도 직접 확인한다.

## 9. 접근성

- 글자 대비 4.5:1 이상, 컨트롤 테두리 3:1 이상. 라이트와 다크에서 모두 확인한다.
- 포커스 표시(`2px solid var(--signal)`)를 지우지 않는다.
- 모든 기능이 키보드로 되고, 모달과 메뉴는 Esc로 닫힌다.
- 색만으로 뜻을 전하지 않는다. 라벨이나 모양을 함께 쓴다.
- 페이지에 `h1` 하나, 섹션은 `aria-labelledby`. 장식은 `aria-hidden="true"`.
- 누르는 영역은 40px 이상을 목표로 한다.

## 10. 새 페이지 체크리스트

1. 번호를 정하고 §6의 표와 메뉴(`components/site-header.tsx`)에 추가한다.
2. `lib/chip/targets.mjs`에 칩 위의 자리를 정한다.
3. §6의 틀로 시작하고 §7의 컴포넌트로 채운다.
4. 새 스타일이 필요하면 `app/pages.css`에 토큰으로 쓴다. `globals.css`에는 추가하지 않는다.
5. 한국어·영어, 라이트·다크, 휴대폰(390px), 동작 줄이기를 확인한다.
6. `npm run check:design`을 통과시킨다.

**외부 참고(21st.dev, 다른 사이트, AI 생성)**: 구조와 동작만 가져온다. 색, 글꼴, 모서리, 그림자, 움직임은 우리 것으로 바꾼 뒤 넣는다.

## 11. 알려진 불일치와 통일 순서

지금 화면이 모두 이 문서를 지키는 것은 아니다. 기존 위반은 [`scripts/design-baseline.json`](../../scripts/design-baseline.json)에 있다.

| 순서 | 할 일 | 지금 |
| --- | --- | --- |
| 1 | 페이지 머리를 공용 `PageHead`로 통일 | 프로그램·일정·소식은 `section-intro`, 갤러리는 `gallery-heading`, 포털은 자체 스타일 |
| 2 | 제목을 `--fs-h1`으로 | `ds-head`는 최대 83px, `section-intro`는 67px, 멤버는 56px |
| 3 | 갤러리 앨범을 새 틀로 | 옛 `detail-hero` 사용 |
| 4 | 10px 이하 글자를 `--fs-micro` 이상으로 | 라벨 곳곳에 9~10px |
| 5 | Sheet의 `--chip-signal`을 `--signal`로 | `pages.css` 4곳 |
| 6 | 글자 크기·분기점을 페이지별로 토큰으로 | 대부분 직접 적은 값 |
| 7 | `globals.css`의 옛 규칙 삭제, 폐기 예정 토큰 제거 | 뒤 파일들이 덮어쓰는 중 |

## 12. 검사와 변경 절차

`npm run check:design`은 색 직접 입력, 폐기 예정·랜딩 전용 토큰, 토큰이 아닌 글자 크기, 다른 글꼴, 정해지지 않은 분기점을 찾는다. Sheet에서는 그림자, blur, 둥근 모서리, 반복 애니메이션도 찾는다. 간격, 자간, 장식 그라디언트, 페이지 틀은 자동으로 보지 않으므로 리뷰에서 확인한다.

- **기존 위반을 고쳤을 때**: `npm run check:design -- --update`로 기준선을 낮춘다.
- **예외가 꼭 필요할 때**: 선언 바로 뒤에 이유를 적는다. `color: #000; /* design-ok: 인쇄용 */`
- **코드를 옮겨 기존 위반의 파일이 바뀔 때**: `npm run check:design -- --accept-new`. 기준선이 늘어난 이유를 PR에 적는다.
- **시스템 자체를 바꿀 때**: 이 문서, 토큰(`design-system.css`), 검사(`check-design.mjs`)를 **같은 PR**에서 바꾼다. 페이지 하나를 위해 토큰을 늘리지 않는다.
