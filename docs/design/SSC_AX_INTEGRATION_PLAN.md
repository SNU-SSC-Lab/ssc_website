# SSC AX 연동 계획 (A17 갤러리 · A18 서버 예약)

- 상태: 설계안 · 2026-11-22 · AX 저장소 `SNU-SSC-Lab/ssc-ax` `main` = `55290de` 기준으로 읽음 (수정 없음)
- 함께 보기: [갤러리 설계](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약 설계](SERVER_RESERVATION_DESIGN.md) · [로드맵](IMPLEMENTATION_ROADMAP.md) · [전체 그림](ARCHITECTURE_OVERVIEW.md)

> 이 문서의 경로는 모두 AX 저장소 기준이다. 구현 PR은 **AX 저장소**에 따로 올리고, AX의 `ax-review` 기준(`.claude/skills/ax-review/SKILL.md`)과 "배포 전에 서버에서 바꿀 것" 목록을 따른다.

## 1. 역할 나누기

| | 홈페이지 (Vercel) | SSC AX (동아리 서버) |
| --- | --- | --- |
| 갤러리 | 커밋된 `data/gallery.json`과 `public/gallery/**`를 읽어 표시 | Notion 읽기 → 공개 필터 → 이미지 변환 → 커밋 |
| 서버 예약 | 로그인, 예약·취소·대기 화면, 예약 확정(DB 트랜잭션) | 알림·대기열 진행·노쇼 판정·서버 감시·서버에 예약 파일 전달 |
| 비밀 | Slack OIDC 비밀, 세션 키, DB 접속(예약 기능만) | Notion·Slack·GitHub 토큰(지금처럼 `secrets.sops.env`), DB 접속(AX 역할) |
| 통신 방향 | 홈페이지 → AX **직접 호출 없음** | AX → GitHub(커밋), AX → DB(밖으로 나가는 연결) |

**원칙**: 홈페이지는 화면, AX는 자동화. AX에는 들어오는 포트를 새로 만들지 않는다(지금도 Socket Mode와 GitHub 웹훅용 Funnel만, `docs/architecture.md` §2).

## 2. 재사용할 것 (확인한 것)

| 기능 | 위치 | 쓰는 곳 |
| --- | --- | --- |
| 라우터 틀 `SSCRouter` (`prefix`, `uses`, `databases`, `write_rules`, `targets`, `rows()`) | `consumers/ssc/routers/base.py:19-97` | A17, A18 |
| A13 공개 패턴 (해시 ID, 공개 필터, 내용이 같으면 커밋 없음) | `consumers/ssc/routers/a13_schedule_publish.py` | A17 |
| 쓰기 승인 규칙 (기본 거부, 라우터별 규칙, 판정 기록) | `consumers/ssc/approvals.py`, `sngd_ax/core/approval.py` | A17, A18 |
| Scheduler `[consumer.schedule]` (명령별 N초, 실패해도 다음 회차) | `sngd_ax/runtime/server.py:217-241`, `consumers/ssc/config.toml:28-42` | A17 1800초, A18 60초 |
| `once=` 중복 방지 (쓰기 결과를 SQLite `results`에 저장) | `sngd_ax/app/router.py:81-136`, `sngd_ax/db_service/results.py` | 알림 DM, 대기 제안 |
| MetricStore (샘플, 상태 `set_state/states`) | `sngd_ax/db_service/metrics.py:14-56` | 이미지 해시 캐시, 서버 지표 |
| SQLite 마이그레이션 (`MIGRATIONS` dict, 현재 v4) | `sngd_ax/db_service/database.py:65-113` | 필요하면 v5 |
| 일반 다운로드 `download(url, max_bytes)` | `sngd_ax/provider/http.py:56-67` | Notion 이미지 |
| Pillow (그래프용으로 이미 의존성) | `pyproject.toml` | 이미지 변환 |
| GitHub 연결 `ssc-website` (`SSC_WEBSITE_TOKEN`, 이 저장소 Contents R/W) | `consumers/ssc/scope.example.toml:12-14, 137-142` | A17 (같은 토큰) |
| A14 서버 감시·알림 스레드·해소·콕핏, `/server` | `consumers/ssc/routers/a14_server_watch.py` | A18 감시 확장 |
| Slack 버튼 + 클릭 처리 (`slack.button.clicked`) | `sngd_ax/provider/slack_forms.py:85-126`, 패턴 `consumers/ssc/routers/ssc_prep_ready.py` | 대기열 [수락]/[거절] |
| Slack 본인에게만 보이는 응답 | `slack.message.ephemeral` | `/server` 확장 |
| 계정 ↔ Slack 매핑 `[server.accounts]`, 담당 `[server.operators]` | `config.local` (Git 밖) | A18 |

## 3. 새로 만들 것

### 3.1 공급자 operation

| operation | 공급자 | 효과 | 내용 | 기능 |
| --- | --- | --- | --- | --- |
| `notion.page.images` | notion | R | 페이지 블록을 읽어 지정 제목(`## Photo Gallery`) 아래 image 블록의 `{block_id, url, caption, last_edited}` 목록. 지금 `plain()`은 파일 URL을 버리고(`notion.py:289-290`), `page.text`는 이미지를 건너뜀(`:513-532`) | A17 |
| `notion.file.download` | notion | R | Notion이 준 서명 URL만(호스트 허용 목록: `prod-files-secure*.s3.*.amazonaws.com`) `http.download`로 받기, 최대 20 MB | A17 |
| `github.tree.commit` | github | U | Git Data API로 여러 파일 추가·삭제를 **한 커밋**에: blob(base64) → tree(`base_tree`) → commit → ref 이동(fast-forward만). 내용이 같으면 커밋 안 함. 경로마다 승인 규칙 검사. 현재 `github.contents.put`은 텍스트·한 파일만(`github.py:394-412`) | A17 |
| `github.tree.list` | github | R | 한 디렉터리(`public/gallery`) 아래 파일 경로·blob sha 목록 (차이 계산용) | A17 |
| `slack.conversation.open` | slack | U | 사용자에게 DM 채널 열기(`conversations.open`). 지금은 이미 있는 DM에 답하는 것만 가능 | A18 |
| `reserve.state.read` / `reserve.state.write` | **새 공급자 `reserve`** (Postgres) | R / U | 예약·대기열 읽기, 상태 변경(제안·만료·노쇼·감사 기록). DB 선택지 ①일 때 | A18 |
| `host.metrics.read` 확장 | host | R | CPU 사용률, 온도(hwmon/thermal), 스로틀링, 전원(노트북) | A18 |
| `host.remote.read` | host | R | 데스크톱의 수집 JSON을 Tailscale SSH(강제 명령)로 가져오기 | A18 (데스크톱 설정 후) |
| `host.file.write` (예약 파일) | host | U | `/var/lib/ssc-reserve/active.json` 하나만 원자적으로 씀(임시 파일 → rename). 관리자가 이 경로 쓰기 권한을 ssc30에 줌 | A18 Phase 3 |

각 operation은 ADR-0008/0009 규칙(검사 순서: 활성화 → 연결 → 허용 목록 → DTO → 리소스 권한 → 승인 → 실행)을 따르고, `contracts/providers/<p>.toml` manifest에 추가한다.

### 3.2 라우터

| 라우터 | 주기 | 하는 일 |
| --- | --- | --- |
| `a17_gallery_publish` | 1800초 | [갤러리 설계 §6](GALLERY_AUTOMATION_DESIGN.md#6-공개-파이프라인-a17_gallery_publish) |
| `a18_reserve_tick` | 60초 | 예약 시작·종료 알림, 노쇼 판정, 대기 제안·만료, 서버 상태 반영, (Phase 3) 예약 파일 갱신 |
| `a18_reserve_buttons` | 이벤트 | Slack [수락]/[거절] 클릭 → DB 트랜잭션 → 메시지 갱신 (PrepReady 패턴) |
| `a18_reserve_sync` | 600초 | 운영진 목록·서버 목록을 DB에 동기화 (`[server.operators]`, Slack 사용자 그룹) |
| `a14_server_watch` 확장 | 60초 | 온도·CPU 사용률 판정, "예약 없는 큰 작업" 판정(예약 DB와 대조) |

라우터끼리 import하지 않는다(CI `check.py`). A14와 A18이 같이 쓰는 판정은 `consumers/ssc/server.py`(이미 `ServerRules` 등 공용) 같은 소비처 공용 모듈에 둔다.

### 3.3 승인 규칙 (`write_rules`)

```python
# a17_gallery_publish — 한 저장소, 두 경로만
{"github.tree.commit": AllOf(Within("owner", ("snu-ssc",), normalize=str.lower),
                             Within("repo", ("ssc_website",), normalize=str.lower),
                             PathsUnder(("data/gallery.json", "public/gallery/")),
                             MaxDeletions(ratio=0.5))}   # 대량 삭제 보호 (새 규칙)

# a18_reserve_tick — DM만, 전체 멘션 금지(공용 guard), 예약 DB 상태 변경만
{"slack.message.post": AnyOf(InDM(), Within("channel_id", (ops_channel,))),
 "slack.conversation.open": Always(),
 "reserve.state.write": Within("table", ("reservations", "waitlist", "audit_log")),
 "host.file.write": Within("path", ("/var/lib/ssc-reserve/active.json",))}
```

- `PathsUnder`, `MaxDeletions`, `InDM`은 새 규칙 클래스다(`sngd_ax/core/approval.py`에 추가). 지금 DM 쓰기는 `direct_messages` 라우터만 허용하는 guard가 있으므로(`approvals.py:56-59`) A18 tick 라우터에 `direct_messages = True` 선언이 필요하다 — 리뷰 포인트.
- 기본 거부는 그대로. 규칙에 없는 경로·채널·표는 요청이 서버를 떠나기 전에 거부된다.

### 3.4 설정 (`config.toml` 틀 + 서버 `config.local.toml`)

```toml
[consumer.schedule]
a17_gallery_publish = 1800
a18_reserve_tick = 60
a18_reserve_sync = 600

[routers.a17_gallery_publish]             # SPEC/ssc/A17
enabled = false                           # on once the Gallery DB has Public and the user approves
repo = "snu-ssc/ssc_website"
json_path = "data/gallery.json"
image_dir = "public/gallery"
section_heading = "Photo Gallery"
max_photo_mb = 20
image = { long_edge = 1600, quality = 80, thumb_edge = 640, thumb_quality = 75 }
max_delete_ratio = 0.5
categories = { "Workshop" = "workshop", "Research Session" = "research", "Kickoff / Orientation" = "kickoff", "Social" = "social", "Other" = "other" }
scopes = { notion = "ssc-notion-gallery", github = "ssc-website" }
# config.local: [notion] gallery = "<DB id>", report channel

[routers.a18_reserve_tick]                # SPEC/ssc/A18
enabled = false
remind_before_minutes = 10
end_warning_minutes = 15
no_show_warn_minutes = 20
no_show_release_minutes = 30
offer_minutes = 15
quiet_hours = ["23:00", "08:00"]          # no waitlist offers at night
scopes = { reserve = "ssc-reserve", slack = "ssc-slack-post", host = "ssc-host" }
```

### 3.5 Scope (서버 `data/ssc/scope.toml`, 틀은 `scope.example.toml`)

| 새 항목 | 내용 |
| --- | --- |
| scope `ssc-notion-gallery` | 연결 `ssc-notion`, root = Gallery DB, actions `notion.database.query`, `notion.page.images`, `notion.file.download` |
| scope `ssc-website` | 기존 항목의 actions에 `github.tree.commit`, `github.tree.list` 추가 (연결·토큰 그대로) |
| 연결 `ssc-reserve` | provider `reserve`, `credential_env = "SSC_RESERVE_DB_URL"` (AX 전용 DB 역할: 정해진 표만 읽기·쓰기) |
| scope `ssc-host` | actions에 확장분 추가, 데스크톱 root 추가(설정 후) |

Notion integration이 Gallery DB를 공유받았는지 **확인 필요** (A13 Events DB처럼 홈과 공유가 분리되어 있으면 따로 초대).

### 3.6 비밀

| 이름 | 어디 | 만드는 사람 |
| --- | --- | --- |
| `SSC_WEBSITE_TOKEN` | 기존 (A17이 재사용) | — |
| `SSC_RESERVE_DB_URL` | AX `secrets.sops.env` | 운영진 (DB 선택 후) |
| `SLACK_OIDC_CLIENT_ID/SECRET`, `SESSION_SECRET`, `RESERVE_DB_URL`(웹 역할) | Vercel 프로젝트 환경변수 (Production / Preview 분리) | 운영 계정 |

Slack 로그인은 **새 Slack 앱**(OIDC 전용, `openid profile`)으로 만들지, 기존 SSCAgent 앱에 Redirect URL을 추가할지 결정 필요. 권한을 섞지 않도록 **별도 앱을 추천**.

## 4. 충돌 방지

| 위험 | 대응 |
| --- | --- |
| A13과 A17이 같은 저장소에 동시에 커밋 | 둘 다 Scheduler의 독립 루프라 겹칠 수 있다. A13은 Contents API(한 파일, sha 비교), A17은 ref fast-forward → 늦은 쪽이 실패하고 다음 회차에 재시도. 서로의 파일을 건드리지 않으므로 데이터 손상 없음 |
| A17 커밋 폭주 | 내용 해시로 같은 결과면 커밋 0. 대량 삭제 보호 |
| A14와 A18 알림 중복 | "예약 없는 큰 작업"은 A14의 기존 `bigjobs` 알림 스레드에 단서로 붙이고 새 최상위 글을 만들지 않음 |
| AX 메모리 (서비스 `MemoryMax=2G`) | 이미지는 한 장씩 처리·해제, 20 MB 상한. 대량 최초 동기화도 장당 수십 MB |
| 수동 실행과 서버 실행 겹침 | 기존 위험(architecture §11). A17도 손으로 돌리지 않는다 |
| A15(Q&A)가 예약을 묻는 경우 | A15 문서 목록에 부원용 예약 안내를 추가(선택), 예약 데이터 자체는 읽지 않음 |

## 5. 네트워크 확인 (Phase 0)

- AX → Postgres(밖으로 5432/TLS): 학내망에서 외부 DB 포트가 막혀 있지 않은지 확인 (`curl`로는 안 되고 `psql` 또는 Python으로 시험). 막혀 있으면 Neon의 HTTP 드라이버 또는 Supabase REST로 대체.
- AX → 데스크톱(Tailscale SSH): 데스크톱 설정 후.
- 홈페이지 → AX: **없음** (설계상).

## 6. SPEC 초안 위치

구현을 시작할 때 AX 저장소에 다음을 만든다(이번 PR에는 포함하지 않음):

- `SPEC/ssc/A17-gallery.md` — 이 문서와 [갤러리 설계](GALLERY_AUTOMATION_DESIGN.md)의 결정 표
- `SPEC/ssc/A18-server-reserve.md` — [서버 예약 설계](SERVER_RESERVATION_DESIGN.md)의 결정 표
- `SPEC/ssc/README.md` 표에 A17·A18 행 추가, `PLAN.md`에 라운드 5
