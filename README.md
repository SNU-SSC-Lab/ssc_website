# SNU SemiCon 웹사이트

서울대학교 반도체 학회 SNU SemiCon(SSC)의 공식 사이트입니다. Next.js 16, React 19, 한국어/영어.

## 먼저 읽기: 디자인 시스템

**화면을 바꾸는 모든 작업은 [디자인 시스템](docs/design/DESIGN_SYSTEM.md)을 따릅니다.** 벗어난 값이 새로 들어오면 PR 검사가 실패합니다.

| 원칙 | 내용 |
| --- | --- |
| 컨셉 | 반도체 데이터시트: 남색 잉크 하나, 1px 선, 각진 모서리, `2.1 / PROGRAMS` 번호 라벨 |
| 두 모드 | **Stage** = 랜딩만(어두운 무대, 3D 칩). **Sheet** = 나머지 전부(종이색 도면) |
| 색 | `--ink` `--paper` `--surface` `--muted` `--line` `--band` `--signal`만. 색상값 직접 입력 금지 |
| 글자·간격 | `--fs-*` 9단계, `--sp-*` 8단계 |
| 페이지 틀 | 메뉴 → 칩 위치 바 → `ds-head` → 번호 섹션 → 푸터. 카드보다 행과 표 |
| 움직임 | 선을 그린다. Sheet에서 떠오름·반복 금지, '동작 줄이기' 지원 |
| 금지 (Sheet) | 그림자, 글로우, blur, 장식 그라디언트, 둥근 모서리, 새 글꼴 |

**화면 작업 순서**

1. [컴포넌트 목록](docs/design/DESIGN_SYSTEM.md#7-컴포넌트)에서 이미 있는 것을 찾습니다.
2. 새 페이지는 [페이지 틀](docs/design/DESIGN_SYSTEM.md#6-내부-페이지의-틀)과 [체크리스트](docs/design/DESIGN_SYSTEM.md#10-새-페이지-체크리스트)를 따릅니다.
3. PR 전에 검사합니다.

```bash
npm run check:design
```

시스템을 바꿔야 한다면 페이지에서 우회하지 말고 [변경 절차](docs/design/DESIGN_SYSTEM.md#12-검사와-변경-절차)를 따라 주세요.

## 실행

Node.js 20.9 이상이 필요합니다.

```bash
npm ci
npm run dev                      # http://localhost:3000
npm run lint
npm run build
node --test tests/*.test.mjs
```

서버 포털의 로그인과 멤버 관리에는 데이터베이스 설정이 필요합니다. [db/README.md](db/README.md)를 보세요. 나머지 페이지는 설정 없이 열립니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `app/[locale]/` | 페이지 (`/ko`, `/en`) |
| `app/design-system.css` | 디자인 토큰과 공통 규칙 |
| `app/pages.css` | 내부 페이지(Sheet) 스타일 |
| `app/chip.css`, `components/chip/`, `lib/chip/` | 랜딩(Stage)과 칩 |
| `app/globals.css` | 옛 스타일. 새 규칙을 추가하지 않습니다 |
| `components/` | 페이지와 공용 컴포넌트 |
| `lib/`, `data/` | 문구, 데이터, 로직 |
| `tests/`, `scripts/` | 테스트, 도구 |

## 문서

- [디자인 시스템](docs/design/DESIGN_SYSTEM.md)
- [칩 무대: 랜딩의 3D 칩과 페이지 전환](docs/design/CHIP_STAGE.md)
- [아키텍처 개요](docs/design/ARCHITECTURE_OVERVIEW.md)
- [구현 로드맵](docs/design/IMPLEMENTATION_ROADMAP.md)
