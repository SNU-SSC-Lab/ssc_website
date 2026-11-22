# 갤러리 자동화 설계 (Feature A · SSC-A17 제안)

- 상태: 설계안 · 2026-11-22 · 구현 전 (코드·Notion·서버 변경 없음)
- 결정됨: 이미지 저장소 = **GitHub 저장소** (사용자, 2026-11-22)
- 함께 보기: [홈페이지 조사](WEBSITE_ARCHITECTURE_AUDIT.md) · [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [로드맵 Phase 1](IMPLEMENTATION_ROADMAP.md#phase-1--gallery-automation) · [전체 그림](ARCHITECTURE_OVERVIEW.md)

## 1. 목표

운영진이 Notion `SSC Moments | Photo Gallery`에 행사와 사진을 올리고 **공개를 승인한 것만** 홈페이지 갤러리에 자동으로 나타나게 한다. 일정(A13)과 같은 원칙을 따른다.

- Notion 토큰은 AX 서버에만 있다. 홈페이지는 커밋된 정적 파일만 읽는다.
- 공개 범위는 AX 승인 규칙 한 곳에서 통제하고, 모든 공개·취소는 Git 커밋으로 남는다.
- 바뀐 것이 없으면 커밋하지 않는다.

## 2. 현재 Notion 구조 (실측, 2026-11-22)

DB **SSC Photo Gallery** (`collection://41a64378-17b6-8169-842a-000b202f2a74`, 페이지 "SSC Moments | Photo Gallery" 아래). 설명: "행사 하나당 항목 하나. 사진은 각 행사 페이지 안에 올립니다."

| 속성 | 종류 | 값 |
| --- | --- | --- |
| Event | title | 행사 이름 |
| Date | date (기간 가능) | |
| Category | select | Workshop · Research Session · Kickoff / Orientation · Social · Other |
| Generation | select | 1st Generation · 2nd Generation · Future Generations |
| Cover | file | 갤러리 카드 대표 사진 1장 |
| Description | text | |

현재 행: **2026 Fall Kickoff**(사진 7장, 캡션 없음), **1차 세션 · 공정소자 주제발표**(사진 7장, 캡션 "1조 · Ge-on-Si Photodetector" 등).

페이지 본문 구조 (템플릿 "Event Photo Album (Template)"):

```
## Event Overview   (행사명·날짜·설명, 세션 기록 링크)
## Photo Gallery    (columns 안에 image 블록, 선택적 캡션, ### 소제목)
## Notes
고화질 원본: SSC 서버 (경로 추후 지정)
```

예상 속성과 다른 점:

- **공개 여부 속성이 없다** (Public, Publish Status, Published At, Website URL, Image Credit 모두 없음).
- 사진은 속성이 아니라 **본문 image 블록**이다. 그래서 DB 조회만으로는 사진을 얻을 수 없고 블록 목록을 읽어야 한다.
- Notion 파일 URL은 서명된 S3 주소라 **곧 만료된다** (MCP 조회 300초, API는 약 1시간). 장기 주소로 쓰면 안 된다 → 복사가 필수다.

## 3. 추가할 속성 (제안, 사람이 추가 · 승인 필요)

기존 DB는 이 설계에서 고치지 않는다. 아래는 운영진이 직접 추가할 목록이다.

| 속성 | 종류 | 누가 씀 | 의미 |
| --- | --- | --- | --- |
| `Public` | checkbox (기본 꺼짐) | 운영진 | **켜야만** 공개. A13 Events와 같은 이름·의미 |
| `Public Captions` | checkbox (기본 꺼짐) | 운영진 | 사진 캡션까지 공개할지. 캡션에 조 이름·연구 주제가 있어서 따로 둠 |
| `Title (EN)` | text | 운영진 | 영어 제목 (없으면 한국어) — A13과 같은 이름 |
| `Description (EN)` | text | 운영진 | 영어 설명 |
| `Image Credit` | text | 운영진 | 사진 출처 표기 (예: "SSC 운영진") |
| `Publish Status` | select: 대기 · 공개됨 · 오류 | **AX** | 마지막 동기화 결과. 사람이 보는 피드백 |
| `Published At` | date | **AX** | 마지막으로 홈페이지에 반영된 시각 |
| `Website URL` | url | **AX** | 홈페이지 행사 페이지 주소 |

AX가 쓰는 세 속성은 선택 사항이다. 넣으면 AX에 `notion.page.update` 쓰기 규칙(이 DB, 이 세 속성만)이 필요하다. 처음에는 **빼고** 시작해도 된다(결과는 Slack `#ax-poc`/`#임원방`에 보고).

### 3.1 사진 한 장 단위 승인

- 행사(`Public`) 단위로 승인하고, **`## Photo Gallery` 제목 아래의 이미지만** 공개한다. 그 밖(Notes, 본문 다른 곳)의 이미지는 내보내지 않는다.
- 특정 사진을 빼려면 `## Photo Gallery` 밖(예: `## 비공개` 제목 아래)으로 옮긴다. 다음 동기화에서 홈페이지에서 빠진다.
- `Cover`는 카드 대표 사진. 비어 있으면 Photo Gallery의 첫 사진을 쓴다.

### 3.2 개인정보·공개 동의 (운영 규칙, 결정 필요)

| 위험 | 대응 |
| --- | --- |
| 사진 속 인물의 공개 동의 | 운영진이 `Public`을 켜기 전에 확인. 동아리 활동 사진 공개 동의를 모집·OT 때 받는 방안(운영진 결정) |
| EXIF의 GPS·촬영 기기 정보 | AX가 변환할 때 **메타데이터를 모두 제거** (§5) |
| 캡션의 이름 | 캡션 기본 비공개(`Public Captions`). 공개해도 사람 이름은 넣지 않는 규칙 |
| 공개 취소 요청 | `Public` 끄기 → 30분 안에 사이트에서 사라짐. **Git 기록에는 남는다** (§6.3) |
| 원본 고화질 | 홈페이지에는 축소본만. 원본은 Notion/SSC 서버에 둔다 |

## 4. 이미지 저장소 비교

| 기준 | A. GitHub 저장소 (**선택**) | B. Cloudflare R2 | C. SSC 서버 |
| --- | --- | --- | --- |
| 비용 | 0원 | 10 GB까지 무료, 전송료 없음(가입·결제 수단 필요) | 0원 |
| 용량 | 축소본 약 0.35 MB/장 → 지금 14장 ≈ 5 MB | 제한 사실상 없음 | 서버 디스크 |
| 저장소 증가 | 연 300장 가정 시 약 100 MB/년. **삭제해도 기록에 남아 줄지 않음** | 저장소 영향 없음 | 영향 없음 |
| 공개 URL 안정성 | 사이트와 같은 도메인, 배포와 함께 원자적으로 바뀜 | 안정적(커스텀 도메인 가능) | 서버가 꺼지면 깨짐 |
| 업로드 자동화 | 기존 `ssc-website` 토큰 재사용. 다중 파일 커밋 오퍼레이션 1개 추가 | 새 공급자(S3 API) + 새 비밀 | 새 웹 서버 설정 |
| 삭제·갱신 | 커밋으로 삭제. 이력에는 남음 | 즉시 삭제 가능 | 즉시 |
| Vercel 호환 | `public/`의 정적 파일 그대로 | `remotePatterns` 설정 필요 | 원격 이미지 설정 + 가용성 문제 |
| 보안 | 새 외부 서비스 없음 | 새 토큰 관리 | **내부 서버를 인터넷에 노출** — 규칙 위반 |
| 유지보수 | 가장 단순 | 계정·버킷 관리 | 서버 관리자 부담 |

**결정**: A. 저장소가 **500 MB**를 넘거나 즉시 완전 삭제가 필요해지면 B로 옮긴다. 옮길 때는 `data/gallery.json`의 `src`만 R2 주소로 바뀌고 화면 코드는 그대로다(`src`가 경로 또는 https URL 둘 다 허용하도록 처음부터 설계).

## 5. 이미지 처리 규칙

| 단계 | 규칙 |
| --- | --- |
| 다운로드 | Notion 블록 API에서 받은 서명 URL로 즉시 받음. 장당 최대 20 MB, 그 이상은 건너뛰고 보고 |
| 공개 확인 | **다운로드 전에** `Public` 확인. 비공개 행사 사진은 서버에도 내려받지 않는다 |
| 회전 | EXIF Orientation 적용 후 |
| 메타데이터 | 색 프로필(ICC)만 남기고 EXIF·GPS·기기 정보 등 **전부 제거** |
| 크기 | 본 이미지 긴 변 1600 px, WebP 품질 80 / 썸네일 긴 변 640 px, 품질 75 |
| 이름 | `public/gallery/<행사해시>/<원본 SHA-256 앞 12자>.webp` 및 `…-thumb.webp`. 내용 해시라 같은 사진은 같은 이름 → **중복 자동 제거**, 캐시 무효화 필요 없음 |
| 순서 | Notion 본문 순서 그대로 (`order` 필드) |
| 도구 | Pillow (AX에 이미 의존성 있음, `pyproject.toml`) |

## 6. 공개 파이프라인 (`a17_gallery_publish`)

이름 확인: AX 라우터는 a05~a15와 ssc_* 이고 SPEC 번호는 A01~A16이 쓰였다(`SPEC/ssc/README.md`). **A17은 비어 있다.**

```mermaid
sequenceDiagram
  participant SCH as Scheduler (30분)
  participant R as a17_gallery_publish
  participant N as Notion
  participant G as GitHub (ssc_website)
  participant V as Vercel
  SCH->>R: publish
  R->>N: Gallery DB 조회 (Public만)
  loop 공개 행사마다
    R->>N: 본문 블록 읽기 → "## Photo Gallery" 아래 image 블록
    R->>N: 서명 URL로 다운로드 (이미 가진 해시면 건너뜀)
    R->>R: EXIF 제거·축소·WebP·해시
  end
  R->>R: data/gallery.json v1 생성, 원하는 파일 목록 계산
  R->>G: 현재 트리 읽기 → 차이(추가·삭제) 계산
  alt 차이 없음
    R-->>SCH: committed=false
  else 차이 있음
    R->>G: blob 생성 → tree → commit → main ref 이동 (한 커밋)
    G->>V: push → 빌드·배포
    R-->>SCH: committed=true, 추가 n · 삭제 m
  end
```

### 6.1 순서와 중간 실패

- 이미지와 JSON을 **한 커밋**으로 올린다(GitHub Git Data API: blob → tree → commit → ref). 그래서 "JSON은 새 사진을 가리키는데 사진 파일이 없는" 중간 상태가 생기지 않는다.
- blob을 만든 뒤 실패하면 고아 blob만 남고(사이트 영향 없음, GitHub가 정리) 다음 회차에 처음부터 다시 한다.
- ref 이동은 **fast-forward만**(`force: false`). 그 사이 사람이 `main`에 커밋했으면 실패 → 다음 회차(30분)에 새 `main` 위에서 다시 계산. 사람 커밋을 덮어쓰지 않는다.
- 행사 하나의 다운로드·변환이 실패하면 **그 행사는 이전에 공개된 상태 그대로 둔다**(이전 JSON의 항목 유지). 다른 행사는 진행. 실패는 보고서 `failed`와 Slack 운영 채널에 남긴다(A14의 `Failures` 방식).
- 결과가 같으면 커밋하지 않으므로 재실행·재시작에 안전하다(A13과 같은 성질). 같은 내용 해시 → 같은 파일 → 차이 없음.

### 6.2 다운로드를 줄이는 법

- 이전 `data/gallery.json`에 Notion 블록 ID 해시 → 파일 해시 대응표(`source` 필드, Notion ID가 아닌 해시)를 둔다. 블록이 그대로이고 `last_edited_time`이 바뀌지 않았으면 다시 받지 않는다.
- 실제 대응표는 AX SQLite(`MetricStore` 상태 또는 `results`)에 두고, 공개 JSON에는 해시만 둔다.

### 6.3 공개 취소

| 상황 | 동작 |
| --- | --- |
| `Public` 끔 | 다음 회차에 그 행사 항목과 `public/gallery/<행사해시>/` 파일을 **삭제하는 커밋** |
| 사진 하나를 Photo Gallery 밖으로 옮김 | 그 사진 파일과 항목 삭제 |
| 행사 행 삭제 | 조회에 안 나오므로 위와 같이 삭제 |
| **완전 삭제 요청**(이력에서도) | 자동으로 하지 않는다. 운영진이 GitHub 이력 정리(force push)를 결정. 저장소는 비공개라 외부에서는 이미 볼 수 없음. 필요가 잦아지면 R2로 전환하는 근거 |
| 대량 삭제 보호 | 한 번에 공개 사진의 50% 넘게 지워지면 커밋하지 않고 운영진에게 확인 요청 (Notion 권한·공유 실수로 전부 사라지는 사고 방지) |

## 7. `data/gallery.json` 계약 (v1 제안)

```json
{
  "version": 1,
  "events": [{
    "id": "3f9a1c2b7d4e",
    "slug": "2026-11-06-fall-kickoff",
    "title": { "ko": "2026 Fall Kickoff", "en": "2026 Fall Kickoff" },
    "description": { "ko": "SSC 2기 킥오프 · 금요일(11/6)·토요일(11/7) 그룹" },
    "start": "2026-11-06", "end": "2026-11-07",
    "category": "kickoff", "generation": 2,
    "credit": null,
    "cover": "p_8c1e0b9f2a10",
    "photos": [{
      "id": "p_8c1e0b9f2a10",
      "src": "/gallery/3f9a1c2b7d4e/8c1e0b9f2a10.webp",
      "thumb": "/gallery/3f9a1c2b7d4e/8c1e0b9f2a10-thumb.webp",
      "width": 1600, "height": 1067,
      "caption": null,
      "alt": { "ko": "2026 Fall Kickoff 현장 사진 1", "en": "2026 Fall Kickoff, photo 1" }
    }]
  }]
}
```

- `id`는 Notion 페이지 ID의 해시(앞 12자), A13 `ScheduleItems.public_id`와 같은 방식. Notion ID·이름·이메일·내부 링크는 넣지 않는다.
- `slug`는 날짜 + 영어 제목(없으면 해시)으로 만들어 주소가 안정적이다. 바뀌면 이전 slug는 사라진다(리디렉션은 후속 검토).
- `category`는 Notion 선택지 → 고정 키(`workshop`, `research`, `kickoff`, `social`, `other`), 화면 라벨은 홈페이지가 ko/en으로 가진다.
- `alt`는 규칙 기반 기본값. Claude로 설명을 만드는 것은 선택 기능(§9).
- 파일에는 시각을 넣지 않는다(내용이 같으면 파일이 같아 커밋이 생기지 않음, A13과 같은 원칙).

## 8. 홈페이지 화면

현재 `GalleryPage`(`components/section-pages.tsx:97`)는 고정 3칸이다. 디자인 언어는 유지하고 데이터만 바꾼다.

| 화면 | 내용 |
| --- | --- |
| `/[locale]/gallery` | 제목·설명(기존 `gallerySection`), **행사 카드 격자**: 대표 사진(썸네일) + `kicker`(카테고리·기수) + 제목 + 날짜 + `↗`. 최신 행사 순. 기존 `.mosaic` 느낌(첫 카드 크게)은 첫 행에만 적용 |
| `/[locale]/gallery/[slug]` (새 페이지) | 행사 제목·날짜·설명, 사진 격자(썸네일), 누르면 기존 `gallery-modal` 스타일 라이트박스(좌우 이동, Esc). `generateStaticParams`로 정적 생성, SEO 메타 포함 |
| 빈 데이터 | `events`가 비었거나 파일이 없으면 **지금의 고정 3칸을 그대로** 보여준다 (기존 화면 손상 없음) |
| 이미지 | 썸네일·본 이미지 모두 미리 축소된 WebP라 `next/image`의 `unoptimized`로 보냄 → Vercel Hobby 이미지 변환 한도(월 5,000)를 쓰지 않음. 레이아웃 흔들림 방지를 위해 `width`/`height` 사용 |

새로 만들 파일(구현 단계): `lib/gallery.mjs`(검증·정렬·slug), `tests/gallery.test.mjs`, `app/[locale]/gallery/[slug]/page.tsx`, `components/gallery-page.tsx`(또는 `section-pages.tsx` 분리), `data/gallery.json`(처음엔 `{ "version": 1, "events": [] }`).
고칠 파일: `components/section-pages.tsx`(GalleryPage), `app/globals.css`(격자·라이트박스), `lib/landing-data.ts`(카테고리 라벨), `app/sitemap.ts`(행사 페이지).

## 9. Claude API

필요 없다. 공개 필터·이미지 변환·JSON 생성·차이 계산은 모두 규칙 기반이다. 선택 기능으로 "사진 대체 텍스트(alt) 초안"을 생각할 수 있지만, 사진을 외부 API로 보내는 일이라 동의 문제가 생기고 비용도 든다 → **기본 꺼짐, 별도 결정 전까지 넣지 않는다.**

## 10. 결정이 필요한 것

1. Notion에 §3 속성 추가 (최소: `Public`, `Title (EN)`, `Public Captions`) — 운영진이 추가
2. 사진 공개 동의 방식 (모집·OT 때 일괄 동의? 행사별 확인?)
3. AX가 Notion에 결과를 쓸지(`Publish Status` 등) 아니면 Slack 보고만 할지
4. 대량 삭제 보호 기준(50%)과 알림 채널
5. 첫 공개 대상: 두 행사 모두인지 (사진 내용은 이 조사에서 열어 보지 않았다 — 운영진이 사진별로 확인)
