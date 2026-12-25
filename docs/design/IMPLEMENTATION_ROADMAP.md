# 구현 로드맵 (Phase 0–4)

- 상태: **Architecture Revision v2** · 2026-11-24 · 설계안, 구현 승인 별도 (v1: 2026-11-22)
- 확정 (2026-11-24): Slack OIDC + `sscNN` 매핑 · CPU/RAM 자원 기반 동시 예약 · 예약 원본 PostgreSQL
- 함께 보기: [홈페이지 조사](WEBSITE_ARCHITECTURE_AUDIT.md) · [갤러리](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약](SERVER_RESERVATION_DESIGN.md) · [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [전체 그림](ARCHITECTURE_OVERVIEW.md)

경로 표기: `web:` = `SNU-SSC-Lab/ssc_website`, `ax:` = `SNU-SSC-Lab/ssc-ax`. 용어는 [전체 그림 §용어](ARCHITECTURE_OVERVIEW.md#용어-모든-문서-공통).

공통 규칙: 홈페이지 PR은 사용자 확인 후 운영 계정이 **Create a merge commit**으로 머지(Hobby 배포 조건). AX 기능은 `#ax-poc`·AX POC 사본에서 먼저 시험한 뒤 켠다. 새 유료 서비스·새 서비스 가입은 비용 비교 후 승인. 서버 설정 변경은 서버 관리자만.

## 한눈에

```mermaid
gantt
  dateFormat YYYY-MM-DD
  axisFormat %m/%d
  section 준비
  Phase 0 하드웨어 점검·용량 확정 :p0, 2026-11-25, 7d
  section 갤러리
  Phase 1 갤러리 자동화 (구현됨, 리뷰·켜기) :p1, 2026-11-25, 10d
  section 서버
  Phase 2 Slack 로그인 + 자원 기반 예약 MVP :p2, after p0, 28d
  Phase 3 cgroup 실행 제한 :p3, after p2, 21d
  Phase 4 운영·백업·문서화 :p4, after p3, 14d
```

기간은 1인 저녁 작업 기준의 대략값이다. Phase 1(구현 끝, 리뷰·PoC만 남음)은 Phase 0과 병렬로 간다. Phase 2는 v1보다 1주 늘렸다(자원 검증 엔진·동시성 테스트·DB 세션).

---

## Phase 0 — 하드웨어 점검 및 예약 가능 자원 확정

| 항목 | 내용 |
| --- | --- |
| 범위 | (완료) 홈페이지·AX 코드 조사, Notion Gallery 구조, 인증 방식 결정, 예약 모델 결정 — 이 문서들. (남음) 서버 하드웨어 점검, **서버별 예약 가능 CPU·RAM·최대 동시 수 확정**, 결정 사항 |
| 할 일 | ① 서버 관리자가 점검 목록([서버 예약 §2.3](SERVER_RESERVATION_DESIGN.md#23-phase-0-점검-목록-관리자가-각-장비에서-실행-결과에서-계정명ip키는-지우고-공유))을 Server A에서 실행 ② 물리 코어·SMT 여부(`lscpu`), `MemTotal`, 계정 slice 실제 값, AX 서비스 상한 ③ A14 8일 지표로 예약 없는 사용량(95백분위) ④ 식 [서버 예약 §4.3](SERVER_RESERVATION_DESIGN.md#43-예약-가능-용량-정하는-법-값은-phase-0-후-확정)으로 예약 가능 용량 제안 → 운영진 확정 ⑤ "노트북 = 동아리 서버" 확인, 온도 센서·Tjmax ⑥ 데스크톱 설정 일정 ⑦ AX에서 외부 Postgres 접속 가능 여부(학내망) ⑧ Notion integration이 Gallery DB만 읽기로 공유됐는지 ⑨ Slack OIDC ID 토큰에 `team_id` 클레임이 있는지(시험 앱) ⑩ 각 문서 끝의 "결정이 필요한 것" |
| 수정할 파일 | 없음 |
| 새 파일 | (선택) `web:docs/design/HARDWARE_AUDIT.md` — 점검 결과 요약(계정·IP·키·배정표 제외)과 확정한 용량 표 |
| 위험 | 관리자 시간 확보 · 노트북 해석이 틀리면 서버 설계 일부 수정 · 물리 코어가 예상보다 적으면 예약 가능 CPU를 낮춰야 함 |
| 비용 | 0원 |
| 테스트 | — (점검 명령은 읽기 전용) |
| 완료 기준 | Server A의 `logical_cpus`, `physical_cores`, `total_ram_gib`, `reservable_cpu`, `reservable_ram_gib`, `max_concurrent`, 요청 범위가 표로 확정되고 날짜(`capacity_verified_at`)가 남음 · DB 공급자 선택·가입 승인 · Phase 2에 필요한 결정(대기열 정책, 매핑 복사본 형태, 공정 사용 시작값)이 정해짐 |

## Phase 1 — Gallery Automation

구현은 끝났다(v1 로드맵의 Phase 1 파일 목록 = PR #11, #47). 남은 것은 리뷰·PoC·켜기다. 설계 변경 없음.

| 항목 | 내용 |
| --- | --- |
| 범위 | 공개 승인 구조(Notion 속성), 이미지 변환·저장(GitHub), A17 Publisher, 홈페이지 갤러리 연결, v2: 완전 삭제·동의 기록 절차 |
| 수정한 파일 (PR) | `web:components/section-pages.tsx`, `web:app/globals.css` · `ax:sngd_ax/provider/{notion,github,__init__}.py`, `ax:sngd_ax/core/approval.py`(`PathsUnder`), `ax:contracts/providers/{notion,github}.toml`, `ax:consumers/ssc/{config,scope.example}.toml`, `ax:consumers/ssc/routers/__init__.py`, `ax:SPEC/ssc/README.md`, `ax:docs/class-map.md`, `ax:consumers/ssc/README.md`, `ax:tests/{ssc_harness,test_action_manifest}.py` |
| 새 파일 (PR) | `web:data/gallery.json`, `web:lib/gallery.mjs`, `web:lib/gallery-data.ts`, `web:tests/gallery.test.mjs`, `web:app/[locale]/gallery/[slug]/page.tsx`, `web:components/gallery-event-grid.tsx`, `web:components/gallery-album-page.tsx` · `ax:consumers/ssc/routers/a17_gallery_publish.py`, `ax:consumers/ssc/gallery_images.py`, `ax:tests/test_gallery_publish.py`, `ax:SPEC/ssc/A17-gallery.md` |
| 남은 순서 | ① PR #11 리뷰·머지(빈 JSON → 화면 변화 없음) ② PR #47 리뷰·머지(꺼진 채) ③ 운영진이 Notion 속성 추가, integration 공유 확인 ④ 동의 기록 방식 결정(§3.3) ⑤ AX를 **PR 브랜치 대상**으로 켜서 시험 커밋 ⑥ 확인 후 `main` 대상으로 전환 ⑦ 로컬 SEO 작업 머지 후 `web:app/sitemap.ts`에 행사 페이지 |
| 기술적 위험 | 행사마다 다른 블록 구조(열 중첩 — 재귀 탐색으로 처리됨) · 다운로드 URL 만료(받은 즉시 처리) · A13과 동시 커밋(fast-forward 실패 → 다음 회차) · 저장소 크기(GitHub 확정, 운영진이 주기적으로 확인 — 갤러리 §6.4) · 공개 취소 후 Git 이력·이전 Vercel 배포에 남음 → 절차([갤러리 §6.3](GALLERY_AUTOMATION_DESIGN.md#63-공개-취소와-완전-삭제)) |
| 예상 비용 | 0원 (GitHub·Vercel 무료, Claude 미사용) |
| 테스트 | (통과) web 32/32 node 테스트, `tsc`, `eslint`, 빈 데이터·샘플 데이터 빌드 · ax 322 테스트(새 11개), `check.py` 전부 PASS · (남음) PoC: AX POC 사본 DB → PR 브랜치 커밋 → 로컬 빌드·화면 확인, 공개 취소 → 삭제 커밋, 대량 삭제 보호 실제 동작 |
| 완료 기준 | `Public` 켠 행사가 30분 안에 홈페이지에 나타나고, 끄면 30분 안에 사라짐. 재실행 시 커밋 0. 비공개 행사 사진은 AX 서버에도 내려받지 않음. 사진에 EXIF·GPS 없음. 데이터가 없을 때 기존 갤러리 화면 그대로. 완전 삭제 절차서가 운영진에게 공유됨 |

## Phase 2 — Slack 로그인 + Resource-Aware Reservation MVP

실행 제한 없음(모델 A). OS 상한은 지금 그대로이고, 화면·DM에 그렇게 적는다.

| 항목 | 내용 |
| --- | --- |
| 범위 | Slack OIDC 로그인(워크스페이스 + 활성 부원 허용 목록), DB 세션·CSRF, 계정 매핑 동기화, 서버 현황(실제 사용량 ↔ 예약량 분리, Stale/Unknown), **CPU/RAM 자원 기반 예약 엔진**(구간 경계 스윕·서버 행 잠금·함수로만 쓰기), 예약·취소·연장, 자원 기반 대기열(FIFO/백필), Slack 알림, 운영진 화면(용량·점검·강제 취소·차단) |
| 선행 결정 | DB 공급자·가입, Slack OIDC 앱(별도 앱 추천), Phase 0 용량 값, 대기열 정책, 매핑 복사본 형태(계정명 / 연결됨), 공정 사용 시작값 |
| 수정할 파일 | `web:package.json`(Postgres 서버리스 드라이버 1개, JWT/JWKS 검증 1개 — 최소로), `web:app/[locale]/layout.tsx`(로그인 상태 표시 여부), `web:components/site-footer.tsx`(부원용 링크), `web:app/robots.ts`(`/server`, `/auth`, `/api` 제외), `web:lib/landing-data.ts`(ko/en 문구) · `ax:sngd_ax/provider/slack.py`(`conversations.open`), `ax:sngd_ax/provider/__init__.py`(reserve 연결), `ax:sngd_ax/core/approval.py`(`InDM`), `ax:consumers/ssc/approvals.py`(DM 허용 라우터), `ax:consumers/ssc/server.py`(계정 → 실행 여부 공용 판정), `ax:consumers/ssc/routers/a14_server_command.py`(`/server`에 내 예약), `ax:consumers/ssc/{config,scope.example}.toml`, `ax:consumers/ssc/routers/__init__.py`, `ax:SPEC/ssc/README.md`, `ax:docs/class-map.md` |
| 새 파일 (web) | `db/schema.sql`(표·인덱스·역할·권한), `db/functions.sql`(`fits`, `reserve`, `extend`, `cancel`, `accept_offer`, `decline_offer`, `offer_next`, `mark_*`, `expire_offers`, `admin_change`, `force_cancel`, `set_capacity`, `set_admission`, `add_maintenance`, `sync_members`, `write_status`, `earliest_fit`, 지연 제약 트리거), `db/seed.dev.sql`(가짜 계정 `ssc99`·`U000TEST`만), `app/[locale]/server/page.tsx`(+ 운영진 `admin/page.tsx`), `components/server-*.tsx`(현황 카드, 예약 폼·타임라인, 내 예약, 대기열), `app/auth/slack/{login,callback}/route.ts`, `app/auth/logout/route.ts`, `app/api/servers/route.ts`, `app/api/reservations/route.ts`(+ `[id]/route.ts`), `app/api/waitlist/route.ts`(+ `[id]/{accept,decline}/route.ts`), `app/api/admin/*`, `lib/server/session.ts`, `lib/server/oidc.ts`, `lib/server/csrf.ts`, `lib/server/reserve-db.ts`(함수 호출만, `server-only`), `lib/reserve-rules.mjs`(화면용 미리보기·범위 검증), `proxy.ts`(가벼운 로그인 리디렉션만, 필요할 때) |
| 새 파일 (테스트) | `web:tests/reserve-rules.test.mjs`, `web:tests/db/*.test.mjs`(Postgres 통합), `web:tests/auth.test.mjs`(가짜 OIDC) |
| 새 파일 (ax) | `ax:sngd_ax/provider/reserve.py`, `ax:contracts/providers/reserve.toml`, `ax:consumers/ssc/routers/a18_reserve_tick.py`, `ax:consumers/ssc/routers/a18_reserve_buttons.py`, `ax:consumers/ssc/routers/a18_reserve_sync.py`, `ax:tests/test_reserve_tick.py`, `ax:tests/test_reserve_sync.py`, `ax:SPEC/ssc/A18-server-reserve.md` |
| 기술적 위험 | 사이트에 처음 생기는 인증·비밀·동적 코드·외부 DB(보안 리뷰 필수) · Route Handler는 CSRF 자동 검사가 없음 · Next 16 Proxy는 세션 관리용이 아님 · 동시성 버그(함수 밖 쓰기 경로) → DB 권한 + 지연 트리거 · Hobby에서 사람 PR은 Preview가 잘 안 생김 → 로컬 Postgres + Preview용 Slack 앱·DB · Slack `team_id` 클레임 · 학내망 DB 접속 · 서버리스 DB 콜드 스타트(첫 요청 지연) · "예약 = 자원 보장" 오해 |
| 예상 비용 | 0원 (Postgres 무료 등급 — 가입 승인 필요). 한도 초과 시 유료 전환은 별도 승인. (선택) GitHub Actions로 DB 통합 테스트 — 무료 한도 안 |
| 완료 기준 | 활성 부원만 Slack으로 로그인 · 매핑 없는 서버는 예약 거부와 안내 · **어떤 동시 요청에서도 예약량이 예약 가능 CPU·RAM·최대 동시 수를 넘지 않음**(테스트로 증명) · 취소·노쇼·조기 종료 시 자원이 반환되고 대기열이 자원 기준으로 평가됨 · 시작·종료·대기 제안 DM이 정확히 한 번 · 중복 수락으로 예약이 둘 생기지 않음 · 화면에서 예약량과 실제 사용량이 다른 막대 · 측정이 오래되면 Stale/Unknown · 부원 안내에 "예약은 자원을 강제·보장하지 않음, 계정 상한 20 GiB 그대로" |

**Phase 2 테스트** ([서버 예약 §12](SERVER_RESERVATION_DESIGN.md#12-테스트-구현-단계-로드맵-phase-23에-배치)의 목록을 모두 포함)

| 묶음 | 테스트 |
| --- | --- |
| Authentication | 다른 Slack Workspace 로그인 거부 · 비활성 부원 로그인 거부(`inactive`, `blocked`, 로그인 중 비활성화 → 다음 요청 거부) · 서버 계정 매핑 누락 시 예약 거부 · 세션 만료(절대 12시간·유휴 2시간) · 로그아웃 후 쿠키 재사용 거부 · CSRF(Origin 다름, 토큰 없음, OAuth `state`·`nonce` 불일치) · 다른 사용자 예약·매핑 조회 차단 · 열린 리디렉션 거부 · 오류 응답·로그에 토큰 없음 |
| Reservation | CPU 초과 예약 거부 · RAM 초과 예약 거부 · 최대 동시 작업 수 초과 거부 · 시간 구간 일부만 겹치는 예약(중간 경계에서 초과 감지) · 예약 시작·종료 경계(반열린 구간) · 서로 다른 서버의 독립 예약 · **동시 요청 20건**(병렬 연결, 초과 0) · 예약 연장 경쟁 · 예약 취소 후 자원 반환 · 조기 종료 시 남은 구간 반환 · 노쇼 해제 · 서버 점검 중·점검 구간 예약 거부 · `admission paused` 거부 · 요청 범위 밖 거부 · 1인 한도 · 같은 `Idempotency-Key` 1건 · 함수 밖 직접 쓰기 권한 오류 · 지연 트리거 · 용량 감소 시 넘치는 예약 보고(자동 취소 없음) · `fits` ↔ 1분 단위 기준 구현 속성 테스트 |
| Waitlist | 일부 자원만 반환되는 경우 · FIFO 순서 · 뒤 순번 우선 제안 정책(`backfill`, `max_skips` 후 FIFO) · 중복 수락(웹+Slack 동시, 두 번 클릭) · 만료된 제안 · 취소와 수락 동시 발생 · 밤 시간 제안 보류 · `held` 자원을 직접 예약이 가져가지 못함 · 예상 가능 시간 |
| AX | 알림 `once`로 재시작해도 1번 · 매핑 동기화(추가·삭제·게스트 제외·대량 삭제 거부) · 서버 현황 기록과 Stale · A14 대조(예약 없는 큰 작업, 예약보다 많이 씀) · DB 연결 실패 시 다음 회차 |
| PoC | `#ax-poc`, 시험용 서버 항목(용량을 작게), 시험 계정 2–3명으로 동시 예약·대기·수락 |

## Phase 3 — cgroup 실행 제한 (모델 B)

| 항목 | 내용 |
| --- | --- |
| 범위 | 예약과 실행 연결(실행기 + 예약 파일), **예약한 CPU·RAM으로 실행**(예약별 slice), 예약 작업 합계 상한(`ssc-reserved.slice`), 온도·CPU 감시, 과열 시 신규 실행·예약 시작 보류, 관리자 긴급 중지 절차. 계정별 기존 상한은 그대로 |
| 선행 | Phase 0 하드웨어 점검, **서버 관리자 합의** (이 단계는 관리자 권한 없이는 할 수 없다) · 20 GiB 초과 예약의 승인 흐름 결정 |
| 수정할 것 (서버, 관리자) | `ssc-comsol` 실행기(예약 파일 확인 → `ssc-reserve-launch`), `ssc-memory request`(예약과 연결), `/etc/systemd/system/ssc-reserved.slice`(예약 가능 용량), `/usr/local/sbin/ssc-reserve-launch` + sudoers 한 줄(이 명령만), `/var/lib/ssc-reserve/` 권한, `lm_sensors`. **`user-UID.slice` 상한은 수정하지 않음** |
| 수정할 파일 (AX) | `ax:sngd_ax/provider/host.py`(온도·사용률·스로틀링·전원, 예약 slice 사용량, 예약 파일 쓰기), `ax:consumers/ssc/server.py`(계정 사용량에 예약 slice 합산), `ax:consumers/ssc/routers/a14_server_watch.py`(온도 알림, 예약 대조), `ax:consumers/ssc/routers/a18_reserve_tick.py`(예약 파일, `admission`), `ax:consumers/ssc/cockpit.py`(온도·예약 타일) |
| 새 파일 | `ax:deploy/server/ssc-run`, `ax:deploy/server/ssc-reserve-launch`(참고 구현, 관리자가 검토 후 설치), `ax:deploy/server/ssc-reserved.slice`(예시), `ax:docs/guides/server-reserve.md`(부원 안내) · 데스크톱 설정 후 `ax:deploy/server/metrics-collector.sh` |
| 기술적 위험 | 실행기 우회(직접 실행) → 감시로 알림 · cgroup 위임·SELinux(Rocky) 정책 · COMSOL GUI(RDP 세션)는 예약 slice로 옮기기 어려움 → 배치부터 · 한 사람이 "예약 RAM + 계정 상한 20 GiB"까지 쓸 수 있음 · `ssc-reserved.slice` 값과 DB 용량 불일치 · 노트북 과열 시 하드웨어 보호(강제 종료)가 소프트웨어 정책보다 먼저 올 수 있음 → 온도 기준 보수적으로 |
| 예상 비용 | 0원 (하드웨어 냉각 보강—노트북 쿨링 패드 등—은 별도 판단) |
| 완료 기준 | 예약 없는 큰 작업은 공식 실행기로 시작할 수 없고, 예약 작업은 예약한 CPU·RAM 안에서만 돈다 · 예약 작업 합계가 예약 가능 용량을 넘지 않는다(커널) · 계정별 상한은 그대로 · 과열·상태 불명 시 새 작업이 시작되지 않고 운영진이 알림을 받는다 · **실행 중 작업을 자동으로 죽이는 경로가 없다** |

**Phase 3 테스트 (Enforcement)**

| 테스트 | 방법 |
| --- | --- |
| 예약과 실제 실행 자원 상한 일치 | 시험 계정 예약(CPU 4, RAM 8) → 실행기로 시작 → `systemctl show ssc-reserved-….slice -p MemoryMax -p CPUQuotaPerSecUSec`가 예약값과 같음 |
| 계정별 기존 상한과 충돌 | 24 GiB 예약 → 예약 slice로만 24 GiB 가능, 같은 계정의 예약 밖 프로세스는 여전히 20 GiB에서 멈춤, `user-UID.slice` 값 변화 없음 |
| 합계 상한 | 예약 slice 합이 `ssc-reserved.slice`를 넘으려 하면 커널이 억제 |
| AX 중단 | AX를 멈춤 → 예약 파일 5분 지나 오래됨 → 실행기 보수 모드(작은 작업만, 큰 작업 안내) |
| DB 연결 실패 | DB 접속 차단 → tick 실패 보고, 마지막 예약 파일 유지 후 만료 처리 |
| 온도 경고 | 기준 임시 하향 모의 → `admission paused`, 신규 실행·예약 시작 보류 → 해소 10분 후 재개 |
| 실행 중 작업 보호 | 예약 종료·과열·노쇼·강제 취소 어느 경우에도 프로세스가 살아 있음(코드 검색 + 시험) |
| 예약 종료 후 실행 중 + 다음 예약 | 다음 예약자·운영진 경고, 실제 자원 부족 시 다음 예약 시작 보류 |
| 예약 파일 없음 | 기본 규칙 동작 |

## Phase 4 — 운영·백업·문서화

| 항목 | 내용 |
| --- | --- |
| 범위 | 장애 복구, 백업, 운영진 대시보드, 로그·감사 기록, 부원용 사용 가이드 |
| 할 일 | DB 일일 백업(관리형 DB 기능 + 주 1회 덤프를 AX가 보관 — 덤프에는 매핑이 들어가므로 AX 서버 안, Git 밖), AX SQLite 백업(지금 없음 — architecture §11), 장애 절차서(AX 중단·DB 중단·서버 중단·과열 시 각각 누가 무엇을), 용량 재점검 주기(학기마다 A14 지표로), Notion "서버 현황" 콕핏에 예약량 타일, 감사 기록 조회 화면, 부원 가이드(Slack 캔버스 — `ssc_guides` 라우터로 게시), 운영진 매뉴얼(매핑 수정 = `config.local`, 용량 변경 = 웹, 완전 삭제 절차) |
| 수정할 파일 | `ax:docs/guides/members.md`, `ax:docs/guides/organizers.md`, `ax:consumers/ssc/routers/a14_server_watch.py`(콕핏), `web:app/[locale]/server/admin/…`(운영진 화면) |
| 새 파일 | `ax:docs/operations/reserve-runbook.md`, `web:docs/design/OPERATIONS.md`(선택) |
| 위험 | 운영진 교체 시 지식 단절 → 절차서와 가이드를 코드 저장소에 두고 AX가 게시 · 백업 덤프의 개인정보 |
| 비용 | 0원 |
| 테스트 | 복구 훈련: DB 덤프에서 복원 후 `reserve.audit.check` 통과, AX 재시작 후 알림 중복 없음, 서버 재부팅 후 예약 파일·감시 재개, 세션 표 복원 시 모든 세션 폐기 |
| 완료 기준 | 운영진 누구나 절차서만 보고 장애에 대응할 수 있고, 부원 가이드가 Slack에 게시되어 있음 |

## 전체 위험 요약

| 위험 | 영향 | 대응 |
| --- | --- | --- |
| 예약을 "자원 보장"으로 오해 (Phase 2) | 신뢰 하락 | 화면·DM 고정 문구, 예약량과 실제 사용량을 다른 막대로, Phase 3 일정 공유 |
| 예약 가능 용량·실제 사용량·계정별 상한 혼동 | 잘못된 기대·잘못된 설정 | 세 용어를 모든 문서·화면에서 구분, 24 GiB 예약은 Phase 3 실행기 없이는 쓸 수 없음을 범위로 막음 |
| 동시성 버그로 초과 예약 | 장부 신뢰 붕괴 | 서버 행 잠금 + 함수로만 쓰기(DB 권한) + 지연 트리거 + 일일 점검 + 동시성 테스트 |
| 매핑 복사본의 개인정보 | 클라우드 DB에 사람↔계정 연결 | 본인 행만 조회, "연결됨"만 두는 대안, 백업 덤프 Git 밖 |
| 서버 관리자 시간 부족 | Phase 3 지연 | Phase 2까지는 관리자 작업 없이 가능하게 설계 |
| 사진 공개 동의 문제 | 개인정보 | 기본 비공개, 운영진 승인, 30분 안 제거, EXIF 제거, 동의 기록, 완전 삭제 절차 |
| 홈페이지에 처음 들어오는 인증 코드 | 보안 | 별도 Slack 앱, 최소 scope, 보안 리뷰, `noindex`, CSRF·세션 테스트 |
| 무료 등급 정책 변경 | 비용 | 가입 시 재확인, 데이터가 작아 이전 쉬움 |
