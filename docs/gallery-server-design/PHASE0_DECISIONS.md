# Phase 0 — 확인 사항과 결정 목록 (Issue #13)

- 상태: 2026-11-24 · Phase 0 **진행 중** (서버 실측과 운영진 결정이 남아 있어 #13은 열어 둔다)
- 기준: 설계 Architecture Revision v2 (PR #10, `9b1c940`) — [전체 그림](../design/ARCHITECTURE_OVERVIEW.md) · [홈페이지 조사](../design/WEBSITE_ARCHITECTURE_AUDIT.md) · [갤러리](../design/GALLERY_AUTOMATION_DESIGN.md) · [서버 예약](../design/SERVER_RESERVATION_DESIGN.md) · [AX 연동](../design/SSC_AX_INTEGRATION_PLAN.md) · [로드맵](../design/IMPLEMENTATION_ROADMAP.md)
- Epic #12 · 이 문서가 다루는 이슈: #13
- 이번 작업에서 하지 않은 것: 서버 접속·명령 실행, DB 생성, 외부 서비스 가입, Notion 수정, 코드 변경. **하드웨어 수치는 추정하지 않았다**(§2.1, 부록 A)
- 용어: CPU = 논리 CPU, RAM = GiB, 물리 자원 ≠ 예약 가능 용량 ≠ 예약량 ≠ 실제 사용량 ≠ 계정별 상한 ([용어표](../design/ARCHITECTURE_OVERVIEW.md#용어-모든-문서-공통))

## 0. 이번에 실제로 확인한 방법

| 항목 | 방법 | 날짜 |
| --- | --- | --- |
| 홈페이지 상태 | `origin/main`, PR 목록 (`gh`) | 2026-11-24 |
| AX 상태 | `SNU-SSC-Lab/ssc-ax` `origin/main`, PR #47, `consumers/ssc/config.toml`·`server.py` 읽기 | 2026-11-24 |
| Notion Gallery 속성 | Notion 커넥터로 DB 스키마 **읽기만** | 2026-11-24 |
| Slack OIDC | Slack 공식 문서 [Sign in with Slack](https://docs.slack.dev/authentication/sign-in-with-slack/), [openid.connect.token](https://docs.slack.dev/reference/methods/openid.connect.token) | 2026-11-24 |
| Postgres 무료 등급 | [Neon pricing](https://neon.com/pricing)(페이지 갱신일 2026-11-04), [Neon plans](https://neon.com/docs/introduction/plans)(2026-11-18), [Supabase pricing](https://supabase.com/pricing), [Supabase free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) | 2026-11-24 |
| 예약 구간 검증 알고리즘 | Python 모델로 속성 테스트·동시성 모의 (저장소에 넣지 않은 일회용 스크립트, §1.5) | 2026-11-24 |

## 1. 확인된 사항

### 1.1 홈페이지 (`SNU-SSC-Lab/ssc_website`)

| 사실 | 근거 |
| --- | --- |
| `main` = `3181a8c` (PR #9 머지). 인증·DB·환경변수·Route Handler(`schedule.ics` 제외) 없음 | `origin/main`, [홈페이지 조사 §1](../design/WEBSITE_ARCHITECTURE_AUDIT.md) |
| 갤러리 화면 PR **#11 열림, 리뷰 없음, 머지 전**. 빈 `data/gallery.json`이면 기존 3칸 그대로 | `gh pr view 11` |
| 설계 PR **#10 열림** (v2 반영 `9b1c940`) — 설계이며 구현 아님 | `gh pr view 10` |
| 로컬 `main`에 커밋 안 된 SEO 작업이 있음 (이번 작업과 무관, 손대지 않음) | `git status` |
| Next 16: Middleware → Proxy, Proxy는 세션 관리용이 아님. Route Handler는 CSRF(Origin) 자동 검사 없음 | `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`, `…/02-guides/data-security.md:540` |

### 1.2 SSC AX (`SNU-SSC-Lab/ssc-ax`)

| 사실 | 근거 |
| --- | --- |
| `main` = `55290de`. 예약(`reserve`) 관련 코드 **없음** | `git grep reserve origin/main` |
| A17 갤러리 PR **#47 열림, CI 성공, 리뷰 없음**, `enabled = false` | `gh pr view 47` |
| 계정 매핑 `[server.accounts]`: 키 = `sscNN`, 값 = Slack ID, 실제 값은 `config.local`(Git 밖). 운영진 `[server.operators]` | `consumers/ssc/config.toml:211-212`(main 기준 주석) |
| 매핑을 쓰는 코드: `ServerRules.accounts_of(user_id)`, `owner_of(account)`, `operators()`, `big_jobs_allowed` | `consumers/ssc/server.py` (`ServerRules`) |
| 지금 매핑은 **서버 하나(Server A)** 기준 | 같은 곳 |
| 큰 계산 규칙 `[server] big_jobs = 3` (3개에서 알림, 부원에게는 "2까지") | `config.toml:215` |
| 계정 메모리 알림 `account_mem_gib = 16` ("억제 시작, cap 20") | `config.toml:202` |
| A14 CPU 표시는 `os.cpu_count()` = **논리 CPU** | `sngd_ax/provider/host.py` |
| AX 문서에 적힌 서버 값 (실측 아님, 문서 값): 20코어(= 논리 CPU 20), RAM 62 GiB(A14 PoC 실측) / 안내문 64 GiB, GPU 없음, 계정 메모리 16 GiB 억제·20 GiB 상한, AX 서비스 `MemoryMax=2G` | `SPEC/ssc/A14-server-watch.md:8`, `PLAN.md:216`, `deploy/README.md:78`, `RESEARCH/contexts/ssc-guides/comsol-run.md:62-70` |

### 1.3 Notion SSC Photo Gallery (읽기만)

| 사실 | 근거 |
| --- | --- |
| 속성: `Event`(title), `Date`, `Category`(5개), `Generation`(3개), `Cover`(file), `Description` | 스키마 조회 2026-11-24 |
| **`Public`, `Public Captions`, `Title (EN)`, `Description (EN)`, `Image Credit` 없음** → A17은 켜도 공개할 행이 없다(모든 행이 비공개로 취급) | 같은 곳 |

### 1.4 Slack OIDC (공식 문서 기준)

| 항목 | 문서 내용 | 설계에 주는 의미 |
| --- | --- | --- |
| 엔드포인트 | 인증 `https://slack.com/openid/connect/authorize`, 토큰 `https://slack.com/api/openid.connect.token`, JWKS `https://slack.com/openid/connect/keys`, discovery `https://slack.com/.well-known/openid-configuration` | 설정값 확정 |
| issuer | `https://slack.com` | `iss` 검증값 |
| 서명 | RS256 | JWKS로 검증 |
| scope | `openid`(필수), `profile`, `email`(선택). Sign in with Slack scope는 다른 scope와 **섞지 않고 별도 흐름** | `openid profile`만. **별도 Slack 앱**이 자연스럽다 |
| 클레임 | 예시 토큰에 `https://slack.com/user_id`, `https://slack.com/team_id`, `sub` | **항상 있는지는 문서에 없음** → 시험 앱으로 확인 필요(§2) |
| `nonce` | 지원, ID 토큰에 그대로 돌아옴. 문서가 비교를 권고 | 설계대로 검증 |
| `state` | 지원 ("forgery" 방지) | 설계대로 검증 |
| PKCE | 토큰 엔드포인트가 `code_verifier`를 받음. 인증 엔드포인트의 `code_challenge` 지원은 **문서에 명시 없음** | 선택 사항. 시험 앱에서 되면 추가 |
| `team` 파라미터 | "인증하려는 워크스페이스" 힌트. **다른 워크스페이스를 막는다는 말은 없음** | 서버의 `team_id` 검사는 **필수** (설계 그대로) |
| ID 토큰 수명 | 예시 `exp − iat` = 300초. 수명 규정은 문서에 없음 | 콜백에서 즉시 검증, 저장하지 않음 |
| refresh token | 회전 지원 | **요청·보관하지 않는다** (웹은 Slack API를 부르지 않음) |
| 게스트·Enterprise Grid | 문서에 없음 | 게스트 제외는 AX 동기화(`users.info`)로 (설계 그대로) |
| redirect URI | 앱 설정의 Redirect URL과 같거나 그 하위 경로. https 강제 여부는 문서에 없음 | Production·Preview·로컬용 URL을 앱에 등록. 로컬은 터널(https) 사용 |
| `response_modes_supported` | `form_post`만 나열(discovery) | 콜백이 GET 쿼리인지 POST인지 **시험 앱으로 확인** — 콜백 Route Handler가 둘 다 받게 둘지 결정 |

### 1.5 CPU/RAM 동시 예약 알고리즘 (지금 환경에서 검증)

[서버 예약 §5.2](../design/SERVER_RESERVATION_DESIGN.md#52-구간-검증-알고리즘-경계-시점-스윕)의 경계 시점 스윕 `fits`를 Python으로 옮겨 시험했다. 용량은 시험용 값(CPU 16, RAM 48 GiB, 동시 3)이며 **실제 서버 값이 아니다.**

| 시험 | 결과 |
| --- | --- |
| 속성 테스트: 무작위 예약 집합 20,000개에서 스윕 결과 vs "1분마다 모든 순간을 세는" 기준 구현 | **불일치 0건** |
| 반열린 구간: 11:00에 끝나는 예약(CPU 16·RAM 48 전부) 뒤 11:00 시작 같은 크기 예약 | 허용 (겹치지 않음) |
| 구간 중간 초과: 12:00–13:00에 CPU 10 예약이 있을 때 10:00–14:00 CPU 8 요청 | 거부 (시작 시점 10:00만 보면 통과하는 경우) |
| 같은 창에 동시 요청 20건, **서버 잠금 없이** 확인 → 삽입 | 20건 모두 승인, **120분 동안 용량 초과** |
| 같은 요청 20건, **서버별 잠금** 안에서 확인 → 삽입 | 3건 승인(동시 3 한도), 초과 0분 |

→ 알고리즘 자체와 "확인과 삽입 사이에 같은 잠금이 필요하다"는 설계 근거는 확인됐다. **Postgres 함수·`FOR UPDATE`·역할 권한에서의 동작은 아직 검증하지 않았다**(DB를 만들지 않았으므로). Phase 2 #16의 DB 통합 테스트에서 같은 시험을 실제 Postgres로 반복한다.

### 1.6 Postgres 무료 등급 (2026-11-24 문서 기준, 가입 전 다시 확인)

| | Neon Free | Supabase Free |
| --- | --- | --- |
| 비용·카드 | $0, 영구, 카드 불필요 | $0 (카드 요구 여부 문서에 없음) |
| 저장 | 프로젝트당 1 GB | DB 500 MB |
| 컴퓨트 | **프로젝트당 월 100 CU-hours**, 소진 시 다음 달까지 정지 | 공유 CPU·500 MB RAM, 월 한도 표시 없음 |
| 유휴 | 5분 유휴 시 0으로 축소(끌 수 없음) | **7일 활동 없으면 일시 정지**(1년 안 복구 가능) |
| 백업 | 6시간 기록(1 GB), 수동 스냅샷 1개 | 자동 백업·PITR **없음** |
| 프로젝트 수 | 100 | 활성 2개 |
| HTTP 접속 | Data API(HTTP) | 연결 문자열로 일반 Postgres 클라이언트 접속 (포트·IPv4 여부는 문서에 없음) |
| 지역(서울·도쿄 등) | 문서에 없음 | 문서에 없음 |

**설계 문서 오류 (이 PR에서 수정)**: [서버 예약 §2.3](../design/SERVER_RESERVATION_DESIGN.md#23-phase-0-점검-목록-관리자가-각-장비에서-실행-결과에서-계정명ip키는-지우고-공유) 점검표의 AX 서비스 이름이 `ssc-ax.service`로 잘못 적혀 있었다. 실제는 사용자 유닛 `ax-server.service`(AX `deploy/README.md:16,49`).

**설계와의 충돌 (새로 발견)**: 설계는 AX가 **1분마다** DB를 읽는다(a18 tick). Neon은 5분 유휴가 없으면 축소되지 않으므로 컴퓨트가 늘 켜진다. 한 달 720시간 × (최소 컴퓨트 크기) CU-hours가 쓰이며, 최소 크기가 0.25 CU라면 약 180 CU-hours로 **무료 한도 100을 넘는다**(최소 크기는 가입 화면에서 확인). Supabase는 1분 조회가 오히려 7일 정지를 막지만 자동 백업이 없다.

## 2. 미확인 사항 (추정하지 않음)

### 2.1 서버 관리자 확인이 필요한 것 — 점검 목록은 부록 A

| 항목 | 왜 필요한가 | 문서 값(참고, 확정 아님) |
| --- | --- | --- |
| "노트북 = 동아리 서버(ssc30이 도는 기계)" 해석 | 서버 A의 정체 | 사용자 답 "노트북은 ssc30과 관련" |
| 물리 코어 수, SMT, 논리 CPU 수 | `physical_cores`, `logical_cpus`, COMSOL `-np` 안내 | 논리 CPU 20 |
| `MemTotal` | `total_ram_gib` | 62 GiB(PoC) / 64 GiB(안내문) |
| 계정 slice 실제 값 | Phase 2 요청 상한, Phase 3 충돌 | 16 GiB / 20 GiB |
| 시스템 몫(OS·AX·sshd·xrdp) | 예약 가능 용량 | AX 2 GiB |
| 예약 없는 평소 사용량(A14 8일 95백분위, 합계만) | 예약 가능 용량 | — |
| 온도 센서, Tjmax, 스로틀링 경로 | 안전 기준 | — |
| cgroup v2 위임, systemd 버전, SELinux | Phase 3 가능 여부 | — |
| 덮개·절전·전원 설정 | 노트북 운영 위험 | — |
| 학내망에서 외부 Postgres(5432/TLS) 접속 | AX → DB | — |
| 데스크톱(Server B) 설정 일정·GPU | Server B 용량 | 설정 전 |
| 서버 관리자의 Phase 3 작업 가능 여부 | Phase 3 일정 | — |

### 2.2 외부 서비스 가입·시험이 필요한 것 (운영진 승인 후)

| 항목 | 할 일 | 비용 |
| --- | --- | --- |
| Postgres 공급자 | §4.1 결정 후 가입 (Production + Preview/개발용 분리) | 무료 등급 |
| Slack OIDC 앱 | 별도 앱 생성, `openid profile`, Redirect URL 등록 | 무료 |
| 시험 로그인 | 시험 앱으로 실제 ID 토큰의 `team_id` 클레임 존재, 콜백 방식(GET/`form_post`), PKCE 수용 여부 확인 — 토큰 값은 기록하지 않고 클레임 **이름**만 기록 | 무료 |
| Vercel 환경변수 | 운영 계정이 Production / Preview 분리 설정 | 무료 |

### 2.3 Notion·운영진 작업이 필요한 것

| 항목 | 담당 |
| --- | --- |
| Gallery DB에 `Public`, `Public Captions`, `Title (EN)`, `Description (EN)`, `Image Credit` 추가 | 운영진 (이 작업에서는 수정하지 않음) |
| Notion integration에 Gallery DB만 **읽기 권한으로** 공유 | 운영진 (확인 미완) |
| 공개할 사진 내용 확인 (첫 공개 대상 2개 행사, 사진 14장) | 운영진 |

## 3. 운영진 결정이 필요한 항목

| # | 결정 | 선택지 | 추천 (§4) | 막는 이슈 |
| --- | --- | --- | --- | --- |
| D1 | 서버별 예약 가능 CPU·RAM·최대 동시 수 | 실측 후 | 식으로 계산한 값 | #16, #51 |
| D2 | 예약 1건 범위 | — | CPU 1–8, RAM 1–20 GiB (Phase 2) | #16 |
| D3 | Postgres 공급자 | Neon / Supabase / Vercel Marketplace(Neon) | **Supabase Free** (조건부) | #15, #16, #49 |
| D4 | Slack 로그인 앱 | 별도 앱 / 기존 SSCAgent | **별도 앱** | #15 |
| D5 | 허용 목록 원천 | 매핑 + 운영진 / + `[server.members]` | **매핑 + 운영진** | #15, #49 |
| D6 | DB의 매핑 복사본 | 계정명(`sscNN`) / "연결됨" 여부만 | **"연결됨"만** (Phase 2) | #15, #49 |
| D7 | 대기열 정책 | 엄격한 FIFO / 백필 + `max_skips` | **백필 + `max_skips = 3`** | #17, #50 |
| D8 | `admission paused` 동안 새 예약 | 모두 거부 / paused 중 시작하는 예약만 거부 | **paused 중 시작하는 예약만** | #16 |
| D9 | 공정 사용 시작값 | 설계 §5.6 | 설계값 그대로 시작 | #16 |
| D10 | 20 GiB 초과·24시간 이상 예약 | — | Phase 2 불가, Phase 3에서 운영진 승인 | #16, #51 |
| D11 | `big_jobs`와 `max_concurrent` | — | Server A `max_concurrent = 2`로 시작 | #16, #50 |
| D12 | "예약 RAM + 계정 상한" 이중 사용 | 감시 알림 / 계정 상한 변경 | **감시 알림만** | #51 |
| D13 | 온도 경고 기준 | 실측 후 | 설계 출발점 85°C 주의 / 92°C 경고, Tjmax 확인 후 조정 | #51 |
| D14 | 갤러리 동의 기록 | ① 일괄 / ② 행사별 `Consent Checked` | **① 일괄** | #48 |
| D15 | AX가 Notion에 공개 결과를 쓸지 | 쓰기 / Slack 보고만 | **Slack 보고만** | #48 |
| D16 | 대량 삭제 보호 기준 | — | 50%, 최소 3개 (구현값) | #48 |
| D17 | 완전 삭제 담당·force push 허용 | — | 운영 계정 보유자 1명, 요청 있을 때만 | #48 |
| D18 | Phase 3 일정·관리자 담당 | — | Phase 2 운영 2–4주 후 | #51 |
| D19 | DB 통합 테스트 자동화 (GitHub Actions 추가) | 추가 / 수동 | 추가 (무료 한도 안) | #16 |

## 4. 추천 기본값과 근거

### 4.1 Postgres 공급자 (D3) — Supabase Free, 조건부

| 근거 | |
| --- | --- |
| 1분 조회와 맞음 | Supabase는 시간 한도가 표시되지 않고, 1분 조회가 7일 정지를 막는다. Neon은 1분 조회로 축소가 일어나지 않아 월 100 CU-hours를 넘을 가능성이 크다(§1.6) |
| 크기 | 예약 데이터는 1년 수천 행, `server_status`는 서버당 1행 → 500 MB의 1%도 안 씀 |
| 약점 | 자동 백업·PITR 없음 → Phase 4(#18, #52)의 AX 주간 덤프를 **Phase 2 운영 시작 전으로 당긴다**(일일 덤프 추천). 활성 프로젝트 2개 한도 → Production 1 + 개발/Preview 1 |
| 가입 시 확인 | 서울·도쿄 지역 선택 가능 여부, 직접 연결 포트·IPv4 지원(학내망), 카드 요구 여부, 무료 등급 이용 조건 |
| Neon을 고른다면 | AX 조회를 바꿔야 한다(예: 1분 tick을 유지하되 DB는 5분 이상 쉬게 — 알림 정밀도가 떨어짐). 설계 변경이므로 운영진 결정 후 문서 수정 |

### 4.2 Slack (D4)

- **별도 OIDC 앱**: Sign in with Slack scope는 다른 scope와 섞지 않는다는 문서 규칙, 봇 권한(SSCAgent)과 분리.
- `openid profile`만, `email` 없음. refresh token 요청·보관 없음.
- 콜백은 `state`, `nonce`, 서명(RS256, JWKS), `iss = https://slack.com`, `aud`, `exp`, `team_id`를 모두 검사. `team` 파라미터는 힌트로만 쓰고 검사를 대신하지 않는다.

### 4.3 허용 목록과 매핑 (D5, D6)

- **허용 목록 = `[server.accounts]`에 계정이 있는 사람 + `[server.operators]`**: 이미 운영진이 관리하는 표라 새 명단이 생기지 않는다. 계정 없는 부원은 예약할 서버가 없으므로 로그인시킬 이유가 적다.
- **DB에는 "연결됨"만 (Phase 2)**: 클라우드 DB에 사람 ↔ 계정 연결을 남기지 않는다. 본인 계정명은 이미 있는 Slack `/server`(본인에게만 보임)에서 확인. 홈페이지에 계정명을 보여 줘야 하면 그때 계정명 복사로 바꾼다(스키마는 같음).

### 4.4 대기열 (D7) — 백필 + `max_skips = 3`

작은 요청이 대부분인 동아리 서버에서 엄격한 FIFO는 자원이 비어 있는데 아무도 못 쓰는 시간을 만든다. 큰 요청이 계속 밀리지 않도록 3번 밀리면 그 서버는 FIFO로 바꾼다. 3은 "하루 안에 한두 번 밀리는 정도"를 허용하는 출발점이며, 운영 기록(밀린 횟수)을 보고 조정한다.

### 4.5 예약 범위·정책 (D2, D8–D11)

| 값 | 추천 | 근거 |
| --- | --- | --- |
| 예약 1건 RAM (Phase 2) | ≤ 20 GiB | 계정 상한이 20 GiB라 그 이상은 Phase 2에서 실제로 쓸 수 없다 |
| 예약 1건 CPU | 1–8 | 예약 가능 CPU의 절반 이하 → 최소 두 사람 동시 (D1 확정 후 비율로 다시 계산) |
| `max_concurrent` (Server A) | 2 | 지금 수동 규칙 "서버 전체 큰 계산 2개"(`comsol-run.md`)와 A14 알림(`big_jobs = 3`)이 그대로 맞는다. 운영 후 3–4로 |
| `admission paused` | paused 동안 **시작하는** 예약만 거부 | 과열은 보통 몇 분 단위. 며칠 뒤 예약까지 막으면 대기열만 꼬인다 |
| 공정 사용 | 설계 §5.6 (낮 4h·밤 12h, 1인 2건, 14일, 연장 2h, 노쇼 20/30분) | 지금 규칙 "큰 계산 1인 1개"와 맞춤 |
| 20 GiB 초과 | Phase 3 + 운영진 승인 (`ssc-memory request` 흐름) | 예약만으로 계정 상한을 우회할 수 없음 |

### 4.6 안전·실행 (D12, D13)

- 이중 사용은 **알림만**: 해결하려면 기존 계정 상한을 바꿔야 하고, 그것은 이 프로젝트가 하지 않기로 한 일이다.
- 온도 기준은 설계의 출발점(85°C 5분 주의, 92°C 3분 경고, [서버 예약 §7.3](../design/SERVER_RESERVATION_DESIGN.md#73-안전-정책-자동으로-프로세스를-죽이지-않는다))으로 두고, CPU 모델의 Tjmax를 본 뒤 경고가 스로틀링보다 먼저 오도록 조정한다. 실측 전에는 확정하지 않는다.

### 4.7 갤러리 (D14–D17)

- 동의는 **모집·OT 때 일괄 동의 + 거부자 명단**(운영진 Notion): A17 코드 변경 없이 운영 절차로 가능.
- AX는 Notion에 쓰지 않는다: integration을 읽기 전용으로 둘 수 있다(쓰기 권한이 없으면 사고 범위가 줄어든다).
- 대량 삭제 보호는 구현값(50%, 최소 3개) 유지.
- 완전 삭제는 요청이 있을 때만, 운영 계정 보유자가 절차([갤러리 §6.3](../design/GALLERY_AUTOMATION_DESIGN.md#63-공개-취소와-완전-삭제))대로. 이전 Vercel 배포 삭제를 먼저 한다.

## 5. 구현 착수 가능 여부

| 이슈 | 지금 착수 | 막는 것 |
| --- | --- | --- |
| #14 홈페이지 갤러리 (PR #11) | **가능** — 리뷰·머지만 남음 | 리뷰어 |
| #48 AX A17 (PR #47) | **리뷰·머지 가능**. 켜기는 불가 | Notion 속성(§2.3), integration 공유, D14 |
| #15 Slack 로그인 | 로컬 개발은 D4·D5·D6 결정 후 가능 | D3 가입, Slack 앱, `team_id` 시험 |
| #49 AX 매핑 동기화 | D5·D6 결정 후 가능 (가짜 DB 공급자로 테스트) | D3, 학내망 DB 접속 |
| #16 예약 엔진 | **스키마·함수·테스트는 로컬 Postgres로 착수 가능** (용량은 DB 값이라 코드에 필요 없음). 운영 배포는 불가 | D1·D2 (배포), D3, D8–D11 |
| #17 대기열 | #16 이후, D7 결정 후 | #16 |
| #50 AX tick·알림 | #16·#17·#49 이후 | 학내망 DB 접속 |
| #51 실행 제한 | **불가** | 하드웨어 점검 전체, 관리자 합의, D10·D12·D13 |
| #18, #52 운영 | Phase 2 이후. 단 백업(§4.1)은 Phase 2 운영 전으로 | D3 |

**Issue #13은 닫지 않는다.** 남은 것: 부록 A의 서버 실측, D1–D19 결정, 외부 서비스 시험(§2.2).

## 6. Phase 1 Gallery의 선행 조건

1. PR #11 리뷰 → 머지 (운영 계정, Create a merge commit) — 화면 변화 없음
2. PR #47 리뷰 → 머지 (`enabled = false`) — 서버 동작 변화 없음
3. 운영진: Gallery DB 속성 5개 추가 (§2.3)
4. 운영진: integration에 Gallery DB만 읽기 공유 확인
5. D14(동의 기록) 결정, 첫 공개 행사의 사진 확인
6. 서버: `scope.toml`(`github.tree.sync`, `ssc-notion-gallery`), `config.local.toml`(`[notion] gallery`, PoC 브랜치)
7. PoC: 사본 DB → PR 브랜치 커밋 → 로컬 빌드
8. `branch = "main"`, `enabled = true`

하드웨어 점검·DB 가입과 **무관하다** — Phase 0의 나머지와 병렬로 진행할 수 있다.

## 7. Phase 2 Server Portal의 선행 조건

| 조건 | 상태 |
| --- | --- |
| D3 Postgres 공급자 결정 + **가입 승인** (Production, 개발/Preview 2개) | 대기 |
| 학내망 → 외부 DB 접속 확인 (부록 A-6) | 대기 |
| D4 Slack OIDC 별도 앱 + 시험 로그인으로 `team_id`·콜백 방식 확인 | 대기 |
| D5·D6 허용 목록·매핑 형태 | 대기 |
| D1·D2 Server A 용량·범위 (배포 전까지) | 대기 (서버 실측 필요) |
| D7–D11 정책 값 | 대기 |
| 백업 방식 (Supabase면 AX 일일 덤프를 Phase 2 운영 전에) | 대기 |
| Vercel 환경변수 (운영 계정) | 대기 |
| 부원 안내 문구 합의: "예약은 자원을 강제·보장하지 않음, 계정 상한 20 GiB 그대로" | 초안은 설계에 있음 |

---

## 부록 A. 서버 관리자용 점검 목록 (읽기 전용)

결과를 공유하기 전에 **계정명, IP, 키, 개인별 계정 배정표를 지운다.** 비밀번호·토큰은 어떤 경우에도 붙이지 않는다. 숫자만 아래 표에 적으면 된다.

| # | 확인 | 명령 | 적을 값 |
| --- | --- | --- | --- |
| A-1 | 기계 정체 | `cat /sys/class/dmi/id/chassis_type; hostnamectl` (호스트명은 지우고) | 노트북/데스크톱, OS 버전 |
| A-2 | CPU | `lscpu \| grep -E 'Model name\|Socket\|Core\|Thread\|^CPU\(s\)'; nproc` | 물리 코어, 스레드/코어, 논리 CPU |
| A-3 | RAM | `free -g; grep MemTotal /proc/meminfo; swapon --show` | MemTotal(GiB), 스왑 |
| A-4 | 계정 상한 | `systemctl show user-$(id -u ssc02).slice -p MemoryHigh -p MemoryMax -p CPUQuotaPerSecUSec` (계정 하나) | MemoryHigh, MemoryMax, CPU 상한 |
| A-5 | 시스템 몫 | (ssc30으로) `systemctl --user show ax-server.service -p MemoryMax` (AX `deploy/README.md:16,49`); 아무도 계산하지 않을 때 `free -g`의 used | AX 상한, 유휴 사용량 |
| A-6 | 외부 DB 접속 | (가입 후) `psql "<연결 문자열>" -c 'select 1'` 또는 `python3 -c "import socket; socket.create_connection(('<host>', 5432), 5)"` | 성공/실패 (연결 문자열은 기록하지 않음) |
| A-7 | 온도 | `sensors`; 없으면 `cat /sys/class/thermal/thermal_zone*/type /sys/class/thermal/thermal_zone*/temp` | 센서 이름, 유휴 온도, CPU 모델 Tjmax |
| A-8 | 스로틀링 | `ls /sys/devices/system/cpu/cpu0/thermal_throttle/ 2>/dev/null` | 있음/없음 |
| A-9 | cgroup | `stat -fc %T /sys/fs/cgroup; cat /sys/fs/cgroup/cgroup.controllers; systemctl --version \| head -1; cat /sys/fs/cgroup/user.slice/cgroup.subtree_control` | cgroup2fs 여부, 컨트롤러, systemd 버전 |
| A-10 | SELinux | `getenforce` | Enforcing/Permissive |
| A-11 | 전원·덮개 | `grep -i -E '^HandleLidSwitch' /etc/systemd/logind.conf; cat /sys/class/power_supply/*/online 2>/dev/null` | 덮개 동작, AC 연결 |
| A-12 | 외부 공개 포트 | `ss -tlnp \| awk '{print $4}'` (주소는 지우고 포트만) | 열린 포트 |
| A-13 | 평소 사용량 | A14 지표 8일치의 기계 전체 메모리·부하 95백분위 (AX 운영자가 SQLite에서 합계만) | GiB, 부하 |
| A-14 | 관리자 | `getent group wheel \| awk -F: '{print $4}' \| tr ',' '\n' \| wc -l` | 인원수만 |
| A-15 | 데스크톱 | 설정 일정, GPU 모델 | 날짜, GPU 유무 |

## 부록 B. 예약 가능 용량 계산표 (실측 후 채움)

[서버 예약 §4.3](../design/SERVER_RESERVATION_DESIGN.md#43-예약-가능-용량-정하는-법-값은-phase-0-후-확정)의 식: 예약 가능 = 물리 − 시스템 몫 − 예약 없는 작업 몫 − 열 여유

| | CPU (논리) | RAM (GiB) | 출처 |
| --- | --- | --- | --- |
| 물리 | ( ) | ( ) | A-2, A-3 |
| − 시스템 몫 | ( ) | ( ) | A-5 |
| − 예약 없는 작업 몫 | ( ) | ( ) | A-13 |
| − 열 여유 (노트북) | ( ) | — | A-7, A-8 |
| **= 예약 가능** | ( ) | ( ) | 운영진 확정 (D1) |
| 최대 동시 수 | ( ) | | D11 |
| 확인 날짜 | ( ) | | `capacity_verified_at` |
