# 홈페이지 구조 조사 (Website Architecture Audit)

- 상태: 조사 완료 · 2026-11-22 · **v2 2026-11-24**: §1–5의 조사 사실은 그대로, 새 인증·예약 엔진이 더하는 요구사항을 §6에 추가
- 대상: `SNU-SSC-Lab/ssc_website` `main` = `3181a8c` (PR #9 머지 직후). 갤러리 화면은 이후 PR #11(리뷰 대기)에 구현됨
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
- 서버 예약 기능은 이 사이트에 처음으로 **동적 서버 코드 + 인증 + 비밀값(환경변수) + 외부 DB**를 들여온다. 그래서 위험과 운영 부담이 갤러리보다 훨씬 크다 → §6, [서버 예약 설계 §6](SERVER_RESERVATION_DESIGN.md#6-인증과-권한-확정-slack-oidc--서버-계정-매핑).
- Next 16 문서(로컬 `node_modules/next/dist/docs/01-app/02-guides/authentication.md`, `…/01-getting-started/15-route-handlers.md`)를 구현 단계에서 먼저 읽는다 (`AGENTS.md` 규칙).

## 3. Deployment

| 항목 | 현재 | 근거·영향 |
| --- | --- | --- |
| 배포 | Vercel이 `main` push마다 Production, 브랜치마다 Preview | deployments API: `Production – ssc-website`, `Preview – ssc-website` (`vercel[bot]`) |
| 플랜 | **Hobby** | SPEC A13 "커밋 계정" 행 |
| 커밋 작성자 제약 (해소) | Hobby + 비공개 저장소에서는 Vercel 계정 주인의 커밋만 배포됐다. **2026-12-22 공개 저장소로 바꾼 뒤** 다른 작성자의 PR도 미리보기가 생긴다(#39에서 확인) | SPEC A13 l.21 |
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
| 커밋 작성자 제한 (해소, 2026-12-22) | 갤러리 커밋은 `SNU-SSC-Lab` 소유 토큰이면 된다 | A13과 같은 `ssc-website` 연결 재사용 |
| 함수 실행 시간·횟수 한도 | 예약 API는 요청이 적어 문제 없을 것 | 구현 시 Vercel 한도 페이지 재확인 |

## 4. 디자인·다국어 유지 원칙 (두 기능 공통)

1. 새 페이지는 `app/[locale]/` 아래, 문구는 `ko`/`en` 둘 다 (영문이 없으면 한국어로 대체 — A13 `title.en` 규칙과 같음).
2. 헤더 메뉴는 `components/site-header.tsx:71`의 배열에 추가. 서버 예약은 **부원 전용**이라 공개 메뉴에 넣지 않고 푸터나 로그인 후 링크로 둔다(검토).
3. 색·여백·`kicker`·`section-v2` 클래스를 재사용하고 새 CSS는 `app/globals.css`의 기존 블록 옆에 둔다.
4. SEO: 공개 페이지(갤러리 행사 상세)는 `lib/seo.ts`(현재 작업 중인 SEO 변경)의 `localizedMetadata`와 `app/sitemap.ts`에 추가. 예약 페이지는 `robots: noindex`.

## 5. 참고: 작업 중인 로컬 변경

이 조사 시점에 로컬 `main`에는 커밋되지 않은 SEO 작업(`lib/seo.ts`, `app/sitemap.ts`, `app/robots.ts`, 각 페이지 metadata)이 있다. 이 설계 PR에는 포함하지 않았다. 새 `/schedule` 페이지는 그 SEO 작업의 `publicSections`·sitemap에 아직 없다.

## 6. 인증·예약 엔진이 홈페이지에 더하는 요구사항 (v2)

확정된 두 결정(Slack OIDC + 계정 매핑, CPU/RAM 자원 기반 동시 예약)이 지금의 **정적 사이트**에 더하는 것. 설계 본문은 [서버 예약 설계](SERVER_RESERVATION_DESIGN.md), 순서는 [로드맵 Phase 2](IMPLEMENTATION_ROADMAP.md#phase-2--slack-로그인--resource-aware-reservation-mvp).

### 6.1 지금과 달라지는 것

| 항목 | 지금 (§1) | 예약 기능 이후 |
| --- | --- | --- |
| 렌더링 | 거의 전부 정적 생성 | 공개 페이지는 그대로 정적. `/[locale]/server`와 `/auth/*`, `/api/*`만 **요청마다 동적**(쿠키 읽음) |
| API | `schedule.ics` 하나(정적) | Route Handler: `/auth/slack/{login,callback}`(GET), `/auth/logout`(POST), `/api/reservations`(GET·POST, `[id]` PATCH·DELETE), `/api/waitlist`(GET·POST·DELETE, 수락·거절 POST), `/api/servers`(GET 현황·예약량 타임라인), `/api/admin/*`(운영진) |
| 외부 의존성 | 없음 | Postgres 드라이버(서버리스용 1개), JWT/JWKS 검증 라이브러리 1개 — **최소로**, 각각 보안 리뷰 |
| 환경변수 | 없음 | `SLACK_OIDC_CLIENT_ID`, `SLACK_OIDC_CLIENT_SECRET`, `SLACK_TEAM_ID`, `RESERVE_DB_URL`(웹 역할), `CSRF_SECRET`, `SITE_ORIGIN` — Production / Preview 분리 |
| 상태 | 없음 | 세션 쿠키 + DB 세션 표 |
| 캐시 | 정적 파일 | 로그인 페이지·API는 `Cache-Control: private, no-store`, 응답에 개인정보가 있으면 절대 캐시하지 않음 |
| 검색엔진 | 전부 공개 | `/[locale]/server`, `/auth/*`, `/api/*`는 `noindex` + `app/robots.ts`에서 제외 |

### 6.2 Next 16에서 확인할 것 (구현 전에 `node_modules/next/dist/docs` 먼저, `AGENTS.md` 규칙)

| 주제 | 확인한 것 / 할 것 |
| --- | --- |
| Middleware → **Proxy** | Next 16에서 Middleware 이름이 Proxy로 바뀌었고, 문서는 Proxy를 "전체 세션 관리·권한 판단용이 아니다"라고 한다(`01-app/01-getting-started/16-proxy.md`). → 로그인 여부 리디렉션 같은 **가벼운 검사만** Proxy에, 세션 검증·권한은 각 Route Handler·서버 컴포넌트에서 DB로 |
| Route Handler | `01-app/01-getting-started/15-route-handlers.md`. 쿠키·헤더 API가 이전 버전과 다를 수 있음 → 문서대로 |
| CSRF | Server Actions는 Origin과 Host를 비교하지만(`01-app/02-guides/data-security.md:540`), **Route Handler는 자동 검사가 없다** → Origin 검사 + CSRF 토큰을 직접 구현 |
| 인증 가이드 | `01-app/02-guides/authentication.md` (세션 관리, 데이터 접근 계층) |
| 데이터 보안 | `01-app/02-guides/data-security.md` (서버 전용 모듈 `server-only`, 클라이언트로 비밀이 새지 않게) |
| 정적/동적 경계 | 동적 페이지가 생겨도 기존 `generateStaticParams`·`dynamicParams = false` 페이지(프로그램·갤러리)는 그대로 정적인지 빌드 출력으로 확인 |

### 6.3 보안 요구사항 (웹 쪽)

- DB 접근은 서버 전용 모듈(`lib/server/*`, `import "server-only"`) 하나로 모으고, 그 모듈은 **DB 함수만 호출**(직접 `insert/update` 없음 — DB 권한으로도 막힘).
- 응답에 다른 사람의 Slack ID·이름·계정명을 넣지 않는다(본인·운영진 제외). 운영진 API는 경로와 검사를 분리.
- 모든 입력(서버 ID, 시각, CPU, RAM, 작업 유형)은 화면과 DB 함수 양쪽에서 검증. 화면 검증은 안내용, 최종은 DB.
- 오류 응답은 코드 + 짧은 문구만. 스택·SQL·토큰을 응답이나 로그에 남기지 않음.
- 보안 헤더: 동적 페이지에 `Content-Security-Policy`(`01-app/02-guides/content-security-policy.md`), `Referrer-Policy: same-origin`.

### 6.4 테스트가 새로 필요한 이유

지금은 `node --test`로 데이터 검증기만 시험한다. 예약 기능은 **동시성·권한·세션**이 핵심이라 단위 테스트만으로는 부족하다.

| 종류 | 무엇 | 어떻게 |
| --- | --- | --- |
| 엔진 단위 | `fits` 경계 시점 스윕, 요청 범위 검증 | Node 테스트 + DB 함수와 같은 규칙의 TS 미리보기 비교 |
| DB 통합 | 동시 요청 20건, 연장 경쟁, 수락 경쟁, 권한(함수 밖 쓰기 거부) | 로컬/CI용 Postgres(같은 메이저 버전)에 스키마 적용 후 병렬 연결 |
| 인증 | 다른 워크스페이스, 비활성, 만료, CSRF, 열린 리디렉션 | 가짜 OIDC 서버(테스트 키로 서명한 ID 토큰) |
| 권한 | 다른 사람 예약·매핑 조회 차단, 운영진 API | Route Handler 호출 테스트 |
| 보안 리뷰 | 인증·세션·DB 코드 전체 | PR마다 사람 리뷰 + `/security-review` |

Preview에는 DB 환경변수를 두지 않으므로 로컬 Postgres와 **Preview용 Slack 앱·DB**로 시험한다. GitHub Actions가 없으므로 DB 통합 테스트를 자동으로 돌리려면 Actions 추가(무료 한도 안)를 검토한다(결정 사항).
