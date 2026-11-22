# 홈페이지 구조 조사 (Website Architecture Audit)

- 상태: 조사 완료 · 2026-11-22 · 설계 단계 (코드 수정 없음)
- 대상: `snu-ssc/ssc_website` `main` = `3181a8c` (PR #9 머지 직후)
- 함께 보기: [전체 아키텍처](ARCHITECTURE_OVERVIEW.md) · [갤러리 자동화](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약](SERVER_RESERVATION_DESIGN.md) · [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [로드맵](IMPLEMENTATION_ROADMAP.md)

> 이 문서의 모든 항목은 저장소 파일을 직접 읽고 확인했다. 확인하지 못한 것은 "미확인"으로 적었다.

## 1. 요약

| 항목 | 현재 상태 | 근거 |
| --- | --- | --- |
| 프레임워크 | Next.js **16.2.4**, React 19.2.4, App Router | `package.json` |
| 언어 | TypeScript (`tsconfig.json`), 일부 로직은 `.mjs` (Node 테스트용) | `lib/*.mjs`, `tests/*.test.mjs` |
| 스타일 | Tailwind 4 + 전역 CSS (`app/globals.css`) + CSS Module (`components/home-page.module.css`) | `postcss.config.mjs` |
| 외부 의존성 | 없음 (next, react, react-dom만) | `package.json` |
| 다국어 | `app/[locale]/…` 경로, `ko`/`en`, 언어 선택 게이트 `app/(language-gate)` | `lib/site-data.ts` |
| 데이터 | 코드 안 상수(`lib/landing-data.ts`, `lib/program-data.ts`) + AX가 커밋하는 `data/schedule.json` | — |
| API Routes | `app/schedule.ics/route.ts` 하나 (빌드 시 생성되는 정적 .ics) | — |
| Server Actions | 없음 | `"use server"` 검색 결과 없음 |
| 인증 | 없음 | — |
| 환경변수 | 사용 안 함 (`process.env` 사용 없음) | — |
| CI | 없음 (`.github/workflows` 없음). 테스트는 `node --test` 수동 | — |
| 배포 | Vercel **Hobby**, `main` push마다 Production, 저장소 **비공개** | GitHub deployments API, SPEC A13 |

## 2. Frontend

### 2.1 라우팅과 다국어

```
app/
  (language-gate)/layout.tsx, page.tsx   ← "/" : 한국어·English 선택
  [locale]/layout.tsx                    ← html lang, 헤더·푸터
  [locale]/page.tsx                      ← 홈
  [locale]/{about,programs,schedule,gallery,news,members,contact}/page.tsx
  [locale]/programs/[slug]/page.tsx      ← 프로그램 상세 (generateStaticParams)
  schedule.ics/route.ts                  ← 구독 캘린더
```

- 언어 목록과 타입은 `lib/site-data.ts`의 `locales`, `Locale`. 문구는 `lib/landing-data.ts`의 `landing[locale]`에 언어별로 있다.
- 새 페이지(갤러리 행사 상세, 서버 예약)는 같은 `app/[locale]/…` 아래 두면 기존 헤더·푸터·다국어 구조를 그대로 쓴다.

### 2.2 Gallery 페이지 (현재)

| 항목 | 내용 | 근거 |
| --- | --- | --- |
| 페이지 | `app/[locale]/gallery/page.tsx` → `GalleryPage` | |
| 컴포넌트 | `components/section-pages.tsx:97` `GalleryPage` (클라이언트 컴포넌트, 클릭 시 모달) | |
| 데이터 출처 | **코드에 고정된 3개 항목** `landing[locale].gallery` | `lib/landing-data.ts:36`(ko), `:49`(en) |
| 항목 모양 | `{ label, title, image?, alt, detail, visual? }` (`type Gallery`) | `lib/landing-data.ts:7` |
| 이미지 위치 | `public/images/activities/jeju-technical-workshop*.jpg` (2.5 MB, 3.9 MB, 원본 크기) | |
| 이미지 처리 | `next/image` `fill` + `sizes`. 설정은 `images.qualities: [75, 90]`만, `remotePatterns` 없음 | `next.config.ts` |
| 레이아웃 | `.mosaic` = 2열 × **2행 고정**(220px), 첫 칸이 2행 차지 → **3칸 전용** | `app/globals.css:2-3` |
| 세 번째 칸 | 사진 없이 CSS 회로 무늬(`visual: "circuit"`) | `app/globals.css:13` |

**결론**: 지금 갤러리는 "행사 N개 × 사진 M장"을 표시할 구조가 아니다. 자동 동기화를 하려면 데이터 파일(`data/gallery.json`)과 그것을 읽는 레이아웃이 필요하다. 다만 디자인 언어(네이비 배경, `kicker` 라벨, 하단 그라데이션 캡션, `↗` 아이콘, 모달)는 그대로 살릴 수 있다 → [갤러리 설계 §8](GALLERY_AUTOMATION_DESIGN.md#8-홈페이지-화면).

### 2.3 Schedule 페이지 (재사용할 패턴)

- `data/schedule.json`(계약 v1)을 **빌드 때** import → `lib/schedule.mjs`가 검증·정렬 → `components/schedule-page.tsx`·`components/upcoming-schedule.tsx`가 표시.
- 검증기와 테스트: `lib/schedule.mjs`, `tests/schedule.test.mjs`. `validateSchedule`은 잘못된 항목에 예외를 던지므로(`lib/schedule.mjs:27-46`) 잘못된 파일이 오면 **빌드가 실패**하고 이전 배포가 그대로 남는다 → 사람이 Vercel 실패 로그로 안다.
- `app/schedule.ics/route.ts`는 같은 JSON으로 .ics를 만든다(정적).
- **갤러리도 같은 방식**(AX가 JSON 커밋 → 빌드 시 읽기 → 검증기 + 테스트)으로 만들면 런타임 API·토큰이 필요 없다.

### 2.4 Server Actions · API Routes · 인증

- Server Actions 없음, 동적 API 없음, 세션·쿠키 없음. 사이트 전체가 **정적 생성**에 가깝다.
- 서버 예약 기능은 이 사이트에 처음으로 **동적 서버 코드 + 인증 + 비밀값(환경변수)**을 들여온다. 그래서 위험과 운영 부담이 갤러리보다 훨씬 크다 → [서버 예약 설계 §6](SERVER_RESERVATION_DESIGN.md#6-인증과-권한).
- Next 16 문서(로컬 `node_modules/next/dist/docs/01-app/02-guides/authentication.md`, `…/01-getting-started/15-route-handlers.md`)를 구현 단계에서 먼저 읽는다 (`AGENTS.md` 규칙).

## 3. Deployment

| 항목 | 현재 | 근거·영향 |
| --- | --- | --- |
| 배포 | Vercel이 `main` push마다 Production, 브랜치마다 Preview | deployments API: `Production – ssc-website`, `Preview – ssc-website` (`vercel[bot]`) |
| 플랜 | **Hobby** | SPEC A13 "커밋 계정" 행 |
| 비공개 저장소 제약 | Hobby + 비공개 저장소에서는 **Vercel 계정 주인(`snu-ssc`)이 작성한 커밋만** 배포된다 | SPEC A13 l.21 |
| → 사람 PR | Preview가 생기지 않는 경우가 많다. 화면 확인은 로컬 빌드 | 같은 곳 |
| → AX 커밋 | 운영 계정의 fine-grained 토큰 `SSC_WEBSITE_TOKEN`(이 저장소만, Contents R/W)으로 커밋 → 배포됨 | AX `consumers/ssc/config.toml` `[routers.a13_schedule_publish]` |
| GitHub Actions | 없음 | |
| 환경변수 | 없음. 예약 기능을 넣으면 Vercel 프로젝트에 처음 생긴다 (Slack OIDC 비밀, DB URL, 세션 키) | |
| Production / Preview 분리 | Vercel 기본 분리만 있음. 데이터·비밀 분리는 없음(필요 없었음) | 예약 기능 시 Preview용 DB·Slack 앱을 따로 둘 것 |
| 외부 API | 없음 (빌드·런타임 모두) | |

### 3.1 무료(Hobby) 플랜 제약 중 이번 기능에 걸리는 것

| 제약 | 영향 | 대응 |
| --- | --- | --- |
| 이미지 최적화: 월 5,000 변환, 캐시 읽기 30만, 캐시 쓰기 10만 (2026-11 확인, [Vercel 문서](https://vercel.com/docs/image-optimization/limits-and-pricing)). 넘으면 30일 대기 또는 새 최적화가 402로 실패한다는 문서가 있음(문서 간 표현이 다름) | 갤러리 사진이 늘면 변환 수가 늘어난다 | AX가 **미리 크기를 줄인 WebP**를 커밋하고, 갤러리 이미지는 `unoptimized`로 그대로 보낸다 (`node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md` `unoptimized` 항목) |
| Hobby는 **비상업·개인 용도** | 동아리 비영리 사이트라 지금과 같음 | 변화 없음 (판단은 운영진) |
| 비공개 저장소 커밋 작성자 제한 | 갤러리 커밋도 운영 계정 토큰으로 해야 배포 | A13과 같은 `ssc-website` 연결 재사용 |
| 함수 실행 시간·횟수 한도 | 예약 API는 요청이 적어 문제 없을 것 | 구현 시 Vercel 한도 페이지 재확인 |

## 4. 디자인·다국어 유지 원칙 (두 기능 공통)

1. 새 페이지는 `app/[locale]/` 아래, 문구는 `ko`/`en` 둘 다 (영문이 없으면 한국어로 대체 — A13 `title.en` 규칙과 같음).
2. 헤더 메뉴는 `components/site-header.tsx:71`의 배열에 추가. 서버 예약은 **부원 전용**이라 공개 메뉴에 넣지 않고 푸터나 로그인 후 링크로 둔다(검토).
3. 색·여백·`kicker`·`section-v2` 클래스를 재사용하고 새 CSS는 `app/globals.css`의 기존 블록 옆에 둔다.
4. SEO: 공개 페이지(갤러리 행사 상세)는 `lib/seo.ts`(현재 작업 중인 SEO 변경)의 `localizedMetadata`와 `app/sitemap.ts`에 추가. 예약 페이지는 `robots: noindex`.

## 5. 참고: 작업 중인 로컬 변경

이 조사 시점에 로컬 `main`에는 커밋되지 않은 SEO 작업(`lib/seo.ts`, `app/sitemap.ts`, `app/robots.ts`, 각 페이지 metadata)이 있다. 이 설계 PR에는 포함하지 않았다. 새 `/schedule` 페이지는 그 SEO 작업의 `publicSections`·sitemap에 아직 없다.
