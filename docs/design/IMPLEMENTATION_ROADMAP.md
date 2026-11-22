# 구현 로드맵 (Phase 0–4)

- 상태: 설계안 · 2026-11-22
- 함께 보기: [홈페이지 조사](WEBSITE_ARCHITECTURE_AUDIT.md) · [갤러리](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약](SERVER_RESERVATION_DESIGN.md) · [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [전체 그림](ARCHITECTURE_OVERVIEW.md)

경로 표기: `web:` = `snu-ssc/ssc_website`, `ax:` = `SNU-SSC-Lab/ssc-ax`.

공통 규칙: 홈페이지 PR은 사용자 확인 후 운영 계정이 **Create a merge commit**으로 머지(Hobby 배포 조건). AX 기능은 `#ax-poc`·AX POC 사본에서 먼저 시험한 뒤 켠다. 새 유료 서비스는 비용 비교 후 승인.

## 한눈에

```mermaid
gantt
  dateFormat YYYY-MM-DD
  axisFormat %m/%d
  section 준비
  Phase 0 조사·결정            :p0, 2026-11-23, 7d
  section 갤러리
  Phase 1 갤러리 자동화        :p1, after p0, 14d
  section 서버
  Phase 2 예약 MVP             :p2, after p1, 21d
  Phase 3 실행 제한·감시       :p3, after p2, 21d
  Phase 4 운영                 :p4, after p3, 14d
```

기간은 1인 저녁 작업 기준의 대략값이다. Phase 1과 Phase 2는 저장소가 겹치지 않으면 병렬도 가능하다.

---

## Phase 0 — Audit

| 항목 | 내용 |
| --- | --- |
| 범위 | (완료) 홈페이지·AX 코드 조사, Notion Gallery 구조 확인, 인증 방식 비교 — 이 문서들. (남음) 서버 하드웨어 점검, 결정 사항 확정 |
| 할 일 | ① 서버 관리자가 점검 목록([서버 예약 설계](SERVER_RESERVATION_DESIGN.md) §2.3)을 Server A에서 실행 ② "노트북 = 동아리 서버" 확인 ③ 데스크톱 설정 일정 ④ AX에서 외부 Postgres 접속 가능 여부(학내망) ⑤ Notion integration이 Gallery DB를 볼 수 있는지 ⑥ 각 문서 끝의 "결정이 필요한 것" |
| 수정할 파일 | 없음 |
| 새 파일 | (선택) 점검 결과 요약을 이 폴더에 `HARDWARE_AUDIT.md`로 (계정·IP·키 제외) |
| 위험 | 관리자 시간 확보, 노트북 해석이 틀리면 서버 설계 일부 수정 |
| 비용 | 0원 |
| 테스트 | — |
| 완료 기준 | 점검 표가 채워지고, 갤러리 결정 5개·예약 결정 7개 중 Phase 1·2에 필요한 것이 정해짐 |

## Phase 1 — Gallery Automation

| 항목 | 내용 |
| --- | --- |
| 범위 | 공개 승인 구조(Notion 속성), 이미지 변환·저장(GitHub), A17 Publisher, 홈페이지 갤러리 연결 |
| 수정할 파일 | `web:components/section-pages.tsx`(GalleryPage → 데이터 기반), `web:app/globals.css`(행사 격자·앨범·라이트박스), `web:lib/landing-data.ts`(카테고리 라벨 ko/en), `web:app/sitemap.ts`·`web:lib/seo.ts`(행사 페이지; SEO 작업이 먼저 머지된 뒤) · `ax:sngd_ax/provider/notion.py`, `ax:sngd_ax/provider/github.py`, `ax:sngd_ax/core/approval.py`(`PathsUnder`, `MaxDeletions`), `ax:contracts/providers/{notion,github}.toml`, `ax:consumers/ssc/config.toml`, `ax:consumers/ssc/scope.example.toml`, `ax:consumers/ssc/routers/__init__.py`, `ax:SPEC/ssc/README.md` |
| 새 파일 | `web:data/gallery.json`(빈 v1), `web:lib/gallery.mjs`, `web:tests/gallery.test.mjs`, `web:app/[locale]/gallery/[slug]/page.tsx`, `web:components/gallery-album.tsx` · `ax:consumers/ssc/routers/a17_gallery_publish.py`, `ax:consumers/ssc/gallery_images.py`(Pillow 변환), `ax:tests/test_gallery_publish.py`, `ax:SPEC/ssc/A17-gallery.md` |
| 순서 | ① 홈페이지 PR(빈 JSON이면 기존 3칸 그대로 → 머지해도 화면 변화 없음) ② AX PR(operation + 라우터, 꺼진 채 배포) ③ 운영진이 Notion 속성 추가 ④ AX를 **PR 브랜치 대상**으로 켜서 시험 커밋(A13 PoC와 같은 방식) ⑤ 확인 후 `main` 대상으로 전환 |
| 기술적 위험 | Notion 블록 구조가 행사마다 다름(columns 중첩) → 재귀 탐색과 테스트 · 이미지 다운로드 URL 만료(1시간) → 받은 즉시 처리 · Git Data API 경합(A13과 동시) → fast-forward 실패 시 다음 회차 · 저장소 크기 증가 → 500 MB 경보 |
| 예상 비용 | 0원 (GitHub·Vercel 무료, Claude 미사용) |
| 테스트 | web: `node --test tests/gallery.test.mjs`(검증기: 잘못된 버전·중복 ID·경로·https만), `npm run build`, `npm run lint`, 로컬 화면 스크린샷(ko/en, 모바일) · ax: 합성 Notion 응답으로 공개 필터(비공개는 다운로드도 안 함), EXIF 제거 확인(변환 후 EXIF 없음), 내용 같음 → 커밋 0, 삭제·대량 삭제 보호, 승인 규칙 거부(다른 경로), 실패 격리(한 행사 실패 시 나머지 진행·이전 상태 유지) · PoC: AX POC 사본 DB → PR 브랜치 커밋 → 로컬 빌드 |
| 완료 기준 | `Public` 켠 행사가 30분 안에 홈페이지에 나타나고, 끄면 30분 안에 사라짐. 재실행 시 커밋 0. 비공개 행사 사진은 AX 서버에도 내려받지 않음. 사진에 EXIF·GPS 없음. 기존 갤러리 화면은 데이터가 없을 때 그대로 |

## Phase 2 — Server Reservation MVP (모델 A: 예약 + 알림, 실행 제한 없음)

| 항목 | 내용 |
| --- | --- |
| 범위 | Slack 로그인(워크스페이스 확인), 서버 현황, 예약 DB, 예약·취소, 대기열, Slack 알림 |
| 선행 결정 | 예약 DB(①/②), Slack OIDC 앱, 공정 사용 시작값 |
| 수정할 파일 | `web:package.json`(DB 드라이버, JWT 검증 라이브러리 — 최소로), `web:app/[locale]/layout.tsx`(로그인 상태 표시 여부), `web:components/site-footer.tsx`(부원용 링크), `web:app/robots.ts`(`/server` 제외) · `ax:sngd_ax/provider/slack.py`(`conversations.open`), `ax:consumers/ssc/approvals.py`(DM 허용 라우터), `ax:consumers/ssc/config.toml`, `ax:consumers/ssc/scope.example.toml` |
| 새 파일 | `web:app/[locale]/server/page.tsx`, `web:app/auth/slack/{login,callback,logout}/route.ts`, `web:app/api/reservations/route.ts`(+ `[id]`), `web:app/api/waitlist/route.ts`, `web:lib/session.ts`, `web:lib/reserve-db.ts`, `web:db/schema.sql`, `web:tests/reserve-rules.test.mjs` · `ax:sngd_ax/provider/reserve.py`, `ax:contracts/providers/reserve.toml`, `ax:consumers/ssc/routers/a18_reserve.py`, `ax:tests/test_reserve_tick.py`, `ax:SPEC/ssc/A18-server-reserve.md` |
| 기술적 위험 | 사이트에 처음 생기는 인증·비밀·동적 코드(보안 리뷰 필수) · Next 16 Route Handler·쿠키 API가 이전 버전과 다름 → `node_modules/next/dist/docs` 먼저 읽기 · Hobby에서 사람 PR은 Preview가 안 생김 → 로컬 + 별도 Preview DB/Slack 앱으로 시험 · Slack `team_id` 클레임 존재 여부(실제 토큰으로 확인) · 학내망에서 DB 접속 |
| 예상 비용 | 0원 (Neon/Supabase 무료 등급 — 가입 승인 필요). 한도 초과 시 유료 전환은 별도 승인 |
| 테스트 | DB: 동시 예약 20건을 병렬로 넣어 겹침 0건(배타 제약), 1인 한도, 대기 수락 경쟁(두 번 클릭·늦은 클릭) · 웹: 다른 워크스페이스 토큰 거부, 만료 세션, CSRF(state 파라미터), 남의 예약 상세 403 · AX: 알림 `once`로 재시작해도 1번, 밤 시간 제안 보류, 노쇼 해제 · PoC: `#ax-poc`, 시험용 서버 항목 |
| 완료 기준 | 부원이 Slack으로 로그인해 예약·취소·대기 가능, 겹치는 예약이 생기지 않음, 시작·종료·대기 제안 DM이 정확히 한 번, 비부원은 페이지 접근 불가, 부원 안내에 "예약은 자원을 보장하지 않음" 명시 |

## Phase 3 — Server Enforcement (모델 B)

| 항목 | 내용 |
| --- | --- |
| 범위 | 예약과 실행 연결(실행기), 예약 작업의 자원 상한, 서버 전체 동시 실행 제한, 온도·CPU 감시, 과열 시 신규 실행 중단, 관리자 긴급 중지 절차 |
| 선행 | Phase 0 하드웨어 점검, **서버 관리자 합의** (이 단계는 관리자 권한 없이는 할 수 없다) |
| 수정할 것 (서버, 관리자) | `ssc-comsol` 실행기(예약 파일 확인 → `systemd-run --scope` 상한), `ssc-memory request`(예약과 연결), `/etc/systemd/system/ssc-reserved.slice`, sudoers 한 줄(정해진 실행 명령만), `/var/lib/ssc-reserve/` 권한, `lm_sensors` |
| 수정할 파일 (AX) | `ax:sngd_ax/provider/host.py`(온도·사용률·스로틀링·전원, 예약 파일 쓰기), `ax:consumers/ssc/server.py`(공용 판정), `ax:consumers/ssc/routers/a14_server_watch.py`(온도 알림, 예약 대조), `ax:consumers/ssc/cockpit.py`(온도 타일) |
| 새 파일 | `ax:deploy/server/ssc-run`(실행기 참고 구현, 관리자가 검토 후 설치), `ax:docs/guides/server-reserve.md`(부원 안내) · 데스크톱 설정 후 `ax:deploy/server/metrics-collector.sh` |
| 기술적 위험 | 실행기 우회(직접 실행) → 감시로 알림 · cgroup 위임·SELinux(Rocky) 정책 · COMSOL 라이선스·GUI 세션이 scope 안에서 정상 동작하는지 · 노트북 과열 시 하드웨어 보호 동작(강제 종료)이 소프트웨어 정책보다 먼저 올 수 있음 → 온도 기준을 보수적으로 |
| 예상 비용 | 0원 (하드웨어 냉각 보강—노트북 쿨링 패드 등—은 별도 판단) |
| 테스트 | 시험 계정으로: 예약 없이 큰 작업 → 거부 메시지, 예약 있으면 상한 적용(`systemctl status`로 확인), 상한 초과 메모리 → 그 scope만 억제, 온도 경고 모의(기준 임시 하향) → 신규 실행 중단·해소 후 재개, 예약 파일 없음 → 기본 규칙 동작 |
| 완료 기준 | 예약 없는 큰 작업은 공식 실행기로 시작할 수 없고, 예약 작업은 예약한 자원 안에서만 돈다. 과열 시 새 작업이 시작되지 않고 운영진이 알림을 받는다. **실행 중 작업을 자동으로 죽이는 경로가 없다** |

## Phase 4 — Operations

| 항목 | 내용 |
| --- | --- |
| 범위 | 장애 복구, 백업, 운영진 대시보드, 로그·감사 기록, 부원용 사용 가이드 |
| 할 일 | DB 일일 백업(관리형 DB 기능 + 주 1회 덤프를 AX가 보관), AX SQLite 백업(지금 없음 — architecture §11), 장애 절차서(AX 중단·DB 중단·서버 중단 시 각각 누가 무엇을), Notion "서버 현황" 콕핏에 예약 현황 추가, 감사 기록 조회 화면, 부원 가이드(Slack 캔버스 — `ssc_guides` 라우터로 게시), 운영진 매뉴얼 갱신 |
| 수정할 파일 | `ax:docs/guides/members.md`, `ax:docs/guides/organizers.md`, `ax:consumers/ssc/routers/a14_server_watch.py`(콕핏), `web:app/[locale]/server/…`(운영진 화면) |
| 새 파일 | `ax:docs/operations/reserve-runbook.md`, `web:docs/design/OPERATIONS.md`(선택) |
| 위험 | 운영진 교체 시 지식 단절 → 절차서와 가이드를 코드 저장소에 두고 AX가 게시 |
| 비용 | 0원 |
| 테스트 | 복구 훈련: DB 덤프에서 복원, AX 재시작 후 알림 중복 없음, 서버 재부팅 후 예약 파일·감시 재개 |
| 완료 기준 | 운영진 누구나 절차서만 보고 장애에 대응할 수 있고, 부원 가이드가 Slack에 게시되어 있음 |

## 전체 위험 요약

| 위험 | 영향 | 대응 |
| --- | --- | --- |
| 예약을 "자원 보장"으로 오해 | 신뢰 하락 | MVP 안내 문구, Phase 3 일정 공유 |
| 서버 관리자 시간 부족 | Phase 3 지연 | Phase 2까지는 관리자 작업 없이 가능하게 설계 |
| 사진 공개 동의 문제 | 개인정보 | 기본 비공개, 운영진 승인, 30분 안 제거, EXIF 제거 |
| 홈페이지에 처음 들어오는 인증 코드 | 보안 | 별도 Slack 앱, 최소 scope, 보안 리뷰, `noindex` |
| 무료 등급 정책 변경 | 비용 | 가입 시 재확인, 데이터가 작아 이전 쉬움 |
