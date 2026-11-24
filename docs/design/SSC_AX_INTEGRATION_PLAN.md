# SSC AX 연동 계획 (A17 갤러리 · A18 서버 예약)

- 상태: **Architecture Revision v2** · 2026-11-24 · 설계안 (v1: 2026-11-22, AX `main` = `55290de` 기준으로 읽음). v2는 A17 구현 브랜치 `feat/a17-gallery-publish`(`e31747a`)와 `consumers/ssc/config.toml`·`server.py`를 다시 읽고 고쳤다. AX 저장소는 이번에 수정하지 않았다
- 확정 (2026-11-24): Slack OIDC + `[server.accounts]` 매핑 · CPU/RAM 자원 기반 동시 예약 · 예약 원본 = PostgreSQL. AX는 DB를 **주기적으로 읽고**, 정해진 DB 함수만 부른다
- 함께 보기: [갤러리 설계](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약 설계](SERVER_RESERVATION_DESIGN.md) · [로드맵](IMPLEMENTATION_ROADMAP.md) · [전체 그림](ARCHITECTURE_OVERVIEW.md)

> 이 문서의 경로는 모두 AX 저장소 기준이다. 구현 PR은 **AX 저장소**에 따로 올리고, AX의 `ax-review` 기준(`.claude/skills/ax-review/SKILL.md`)과 "배포 전에 서버에서 바꿀 것" 목록을 따른다. 용어(CPU = 논리 CPU, GiB, 예약 가능 용량·예약량·실제 사용량·계정별 상한)는 [전체 그림](ARCHITECTURE_OVERVIEW.md#용어-모든-문서-공통)과 같다.

## 1. 역할 나누기

| | 홈페이지 (Vercel) | 예약 DB (PostgreSQL) | SSC AX (동아리 서버) |
| --- | --- | --- | --- |
| 갤러리 | 커밋된 `data/gallery.json`과 `public/gallery/**`를 읽어 표시 | — | Notion 읽기 → 공개 필터 → 이미지 변환 → 커밋 |
| 서버 예약 | 로그인, 예약·취소·연장·대기 화면, 예약 함수 호출 | **예약 엔진**(구간 자원 검증·잠금·상태 전이·대기열 평가) | 알림·대기 제안 DM·노쇼 판정·시작/종료 처리·서버 현황 기록·매핑 동기화·(Phase 3) 예약 파일 |
| 비밀 | Slack OIDC 비밀, CSRF 키, DB 접속(웹 역할) | — | Notion·Slack·GitHub 토큰(지금처럼 `secrets.sops.env`), DB 접속(AX 역할) |
| 통신 방향 | 홈페이지 → AX **직접 호출 없음**. AX 설정도 읽지 않음 | 양쪽에서 들어오는 연결만 받음 | AX → GitHub(커밋), AX → DB·Slack(밖으로 나가는 연결) |

**원칙**: 홈페이지는 화면, DB는 예약의 진실, AX는 자동화. AX에는 들어오는 포트를 새로 만들지 않는다(지금도 Socket Mode와 GitHub 웹훅용 Funnel만, `docs/architecture.md` §2).

## 2. 재사용할 것 (확인한 것)

| 기능 | 위치 | 쓰는 곳 |
| --- | --- | --- |
| 라우터 틀 `SSCRouter` (`prefix`, `uses`, `databases`, `write_rules`, `targets`, `rows()`) | `consumers/ssc/routers/base.py:19-97` | A17, A18 |
| A13 공개 패턴 (해시 ID, 공개 필터, 내용이 같으면 커밋 없음) | `consumers/ssc/routers/a13_schedule_publish.py` | A17 |
| 쓰기 승인 규칙 (기본 거부, 라우터별 규칙, 판정 기록) | `consumers/ssc/approvals.py`, `sngd_ax/core/approval.py` | A17, A18 |
| Scheduler `[consumer.schedule]` (명령별 N초, 실패해도 다음 회차) | `sngd_ax/runtime/server.py:217-241`, `consumers/ssc/config.toml` | A17 1800초, A18 60초·600초 |
| `once=` 중복 방지 (쓰기 결과를 SQLite `results`에 저장) | `sngd_ax/app/router.py:81-136`, `sngd_ax/db_service/results.py` | 알림 DM, 대기 제안 DM |
| MetricStore (샘플, 상태 `set_state/states`) | `sngd_ax/db_service/metrics.py:14-56` | A17 `a17:published`, A18 마지막 동기화 상태 |
| `Failures.guard` (한 항목 실패를 격리) | `sngd_ax/app` | A17 행사별, A18 예약별 |
| 일반 다운로드 `download(url, max_bytes)` | `sngd_ax/provider/http.py:56-67` | Notion 이미지 |
| Pillow | `pyproject.toml` | 이미지 변환 |
| GitHub 연결 `ssc-website` (`SSC_WEBSITE_TOKEN`, 이 저장소 Contents R/W) | `consumers/ssc/scope.example.toml` | A17 (같은 토큰) |
| A14 서버 감시·알림 스레드·해소·콕핏, `/server` | `consumers/ssc/routers/a14_server_watch.py`, `a14_server_command` | A18 현황 기록·대조 |
| `ServerRules`: `accounts_of(user_id)`, `owner_of(account)`, `operators()`, `big_jobs_allowed` | `consumers/ssc/server.py:110-135` | A18 매핑 동기화, 대조 |
| Slack 버튼 + 클릭 처리 (`slack.button.clicked`) | `sngd_ax/provider/slack_forms.py:85-126`, 패턴 `consumers/ssc/routers/ssc_prep_ready.py` | 대기 [수락]/[거절] |
| Slack 본인에게만 보이는 응답 | `slack.message.ephemeral` | `/server`에 내 예약 표시 |
| 계정 ↔ Slack 매핑 `[server.accounts]`, 담당 `[server.operators]` | `consumers/ssc/config.toml:226-227` 주석, 실제 값은 `config.local` (Git 밖) | A18 동기화의 **원본** |

## 3. A17 갤러리 — 구현됨 (PR #47, 꺼진 채)

v1의 계획과 실제 구현이 다른 곳을 구현 기준으로 맞췄다. 설계 방향은 같다.

| v1 계획 | 구현 (`feat/a17-gallery-publish`) |
| --- | --- |
| `github.tree.commit` + `github.tree.list` | **`github.tree.sync`** 하나 (관리 경로를 정확히 주어진 파일들로 맞춤: 추가·갱신·삭제를 한 커밋, fast-forward만, 바뀐 게 없으면 커밋 없음) |
| 승인 규칙 `MaxDeletions(ratio=0.5)` | 대량 삭제 보호는 operation 안(`max_delete_ratio`, `max(3, ratio × 관리 파일)` 초과 시 거부)에 두고, 승인 규칙은 `PathsUnder("managed", …)`만 새로 추가 |
| 파일 이름 = 원본 내용 해시 | 블록 ID·수정 시각 해시 (다운로드 전에 이름을 알 수 있음) |
| 손으로 지운 파일 | `KeptFileMissing` 오류 → 상태를 비우고 다음 회차에 다시 복사 |

- operation: `notion.page.images`(R), `notion.file.download`(R, Notion 파일 호스트만, 20 MB), `github.tree.sync`(U)
- 승인 규칙: `AllOf(Within owner, Within repo, PathsUnder("managed", ("data/gallery.json", "public/gallery/")))`
- 설정 `[routers.a17_gallery_publish]` (`enabled = false`, `max_delete_ratio = 0.5`), scope `ssc-notion-gallery`(root = Gallery DB 하나)
- SPEC: AX `SPEC/ssc/A17-gallery.md`. 자세한 설계는 [갤러리 설계](GALLERY_AUTOMATION_DESIGN.md)
- v2 보완(문서만, 코드 변경 없음): 완전 삭제 절차, 이전 Vercel 배포, 동의 기록, integration 권한 → [갤러리 §3.3, §6.3](GALLERY_AUTOMATION_DESIGN.md#63-공개-취소와-완전-삭제)

## 4. A18 서버 예약 — 새로 만들 것

### 4.1 공급자 operation (ID 형식 `{provider}.{resource}.{verb}`)

새 공급자 **`reserve`** (Postgres). AX DB 역할(`ssc_ax`)은 표에 직접 쓰지 못하고 정해진 함수만 실행한다([서버 예약 §5.4](SERVER_RESERVATION_DESIGN.md#54-동시성과-원자성)). 그래서 operation 하나 = DB 함수 하나로 대응시킨다.

| operation | 효과 | DB 함수 / 쿼리 | 쓰는 라우터 |
| --- | --- | --- | --- |
| `reserve.reservations.list` | R | 시작·종료가 가까운 예약, `held` 제안, 상태별 (CPU·RAM 포함) | tick |
| `reserve.reservations.transition` | U | `mark_active` · `complete` · `mark_no_show` · `expire_offers` 중 하나 (인자 `function`) | tick |
| `reserve.offers.answer` | U | `accept_offer` · `decline_offer` (Slack 클릭한 사람의 ID로) | buttons |
| `reserve.waitlist.evaluate` | U | `offer_next(server)` (조용한 시간 끝, 놓친 평가 보정) | tick |
| `reserve.members.sync` | U | `sync_members(json)` (허용 목록·역할·서버별 매핑, 대량 삭제 보호) | sync |
| `reserve.status.write` | U | `write_status(server, measured_at, online, cpu%, load, ram, temp, throttled, gpu)` | tick |
| `reserve.admission.set` | U | `set_admission(server, open/paused, reason)` (과열·상태 불명) | tick |
| `reserve.audit.check` | R | 모든 서버·경계 시점에서 예약량 ≤ 용량 점검 (하루 1번) | tick |
| `slack.conversation.open` | U | `conversations.open` — 사용자에게 DM 채널 열기. 지금은 이미 있는 DM에 답하는 것만 가능 | tick |
| `host.metrics.read` 확장 | R | CPU 사용률, 온도(hwmon/thermal), 스로틀링, 전원(노트북), (Phase 3) 예약 slice별 사용량 | A14 |
| `host.remote.read` | R | 데스크톱의 수집 JSON을 Tailscale SSH(강제 명령)로 | A14 (데스크톱 설정 후) |
| `host.file.write` | U | `/var/lib/ssc-reserve/active.json` 하나만 원자적으로(임시 파일 → rename). 관리자가 이 경로 쓰기 권한을 ssc30에 줌 | tick (Phase 3) |

각 operation은 ADR-0008/0009 규칙(검사 순서: 활성화 → 연결 → 허용 목록 → DTO → 리소스 권한 → 승인 → 실행)을 따르고, `contracts/providers/reserve.toml` manifest에 추가한다. DTO의 CPU는 정수(논리 CPU), RAM은 정수 GiB다.

### 4.2 라우터

| 라우터 | 주기 | 하는 일 |
| --- | --- | --- |
| `a18_reserve_tick` | 60초 | 시작 10분 전·종료 15분 전·종료 DM, `booked → active`, 종료 → `completed`, 노쇼 판정(A14 샘플 + 매핑으로 그 계정의 실행 확인, 20분 DM / 30분 해제), 만료 제안 처리, 대기 제안 DM, 서버 현황 기록, 과열 시 `admission paused`, (Phase 3) 예약 파일 갱신 |
| `a18_reserve_buttons` | 이벤트 | Slack [수락]/[거절] 클릭 → `reserve.offers.answer` → 메시지 갱신 (PrepReady 패턴). 웹 버튼과 동시에 눌려도 DB 함수가 하나만 성공시킴 |
| `a18_reserve_sync` | 600초 | `[server.accounts]`·`[server.operators]` → `sync_members` (§5) |
| `a14_server_watch` 확장 | 60초 | 온도·CPU 사용률 판정, 예약량 ↔ 실제 사용량 대조 (§6) |

라우터끼리 import하지 않는다(CI `check.py`). A14와 A18이 같이 쓰는 판정(계정 → 실행 여부, 예약 대조)은 `consumers/ssc/server.py` 같은 소비처 공용 모듈에 둔다.

### 4.3 승인 규칙 (`write_rules`)

```python
# a18_reserve_tick — DM만(전체 멘션 금지 guard 그대로), 정해진 DB 함수만, 예약 파일 하나만
{"slack.message.post": AnyOf(InDM(), Within("channel_id", (ops_channel,))),
 "slack.conversation.open": Always(),
 "reserve.reservations.transition": Within("function", ("mark_active", "complete", "mark_no_show", "expire_offers")),
 "reserve.waitlist.evaluate": Always(),
 "reserve.status.write": Within("server_id", servers),
 "reserve.admission.set": Within("server_id", servers),
 "host.file.write": Within("path", ("/var/lib/ssc-reserve/active.json",))}

# a18_reserve_buttons — 수락·거절만
{"reserve.offers.answer": Within("function", ("accept_offer", "decline_offer"))}

# a18_reserve_sync — 동기화 하나만
{"reserve.members.sync": Always()}
```

- `InDM`은 새 규칙 클래스다(`sngd_ax/core/approval.py`). 지금 DM 쓰기는 `direct_messages` 라우터만 허용하는 guard가 있으므로(`approvals.py:56-59`) A18 tick 라우터에 `direct_messages = True` 선언이 필요하다 — 리뷰 포인트.
- AX 승인 규칙(어떤 함수를 부를 수 있나)과 DB 역할 권한(어떤 함수를 실행할 수 있나)이 **이중으로** 막는다. 둘 중 하나가 빠져도 표 직접 쓰기는 불가능하다.

### 4.4 설정 (`config.toml` 틀 + 서버 `config.local.toml`)

예약 가능 용량·요청 범위·최대 동시 수는 **DB `servers` 표**에 있고 운영진이 웹에서 바꾼다(AX 설정에 두면 웹과 두 군데가 됨). AX 설정에는 AX가 하는 일의 시간 값과 매핑만 둔다.

```toml
[consumer.schedule]
a18_reserve_tick = 60
a18_reserve_sync = 600

[routers.a18_reserve_tick]                # SPEC/ssc/A18
enabled = false
servers = ["a-laptop"]                    # DB servers.id (데스크톱 설정 후 "b-desktop")
host_of = { "a-laptop" = "local" }        # 측정 방법: 이 기계 / Tailscale SSH
remind_before_minutes = 10
end_warning_minutes = 15
no_show_warn_minutes = 20
no_show_release_minutes = 30
offer_minutes = 15
quiet_hours = ["23:00", "08:00"]          # no waitlist offers at night
stale_minutes = 5                         # 측정이 이보다 오래되면 Stale, admission 판단 보수적으로
temp_warn_c = 85                          # Phase 0 후 확정
temp_pause_c = 92
scopes = { reserve = "ssc-reserve", slack = "ssc-slack-post", host = "ssc-host" }

[routers.a18_reserve_sync]
enabled = false
max_remove_ratio = 0.5                    # 한 번에 매핑 절반 넘게 사라지면 거부·알림
exclude_guests = true                     # Slack users.info is_restricted / is_ultra_restricted / deleted
scopes = { reserve = "ssc-reserve", slack = "ssc-slack" }

# config.local (Git 밖)
# [server.accounts] ssc02 = "U..."        # 기존: Server A 계정 -> Slack 사용자 (원본)
# [server.b.accounts] ssc02 = "U..."      # 데스크톱이 생기면 (형식은 A18 구현 때 확정)
# [server.members] extra = ["U..."]       # (선택) 계정 없이 로그인만 허용할 부원
```

### 4.5 Scope (서버 `data/ssc/scope.toml`, 틀은 `scope.example.toml`)

| 새 항목 | 내용 |
| --- | --- |
| 연결 `ssc-reserve` | provider `reserve`, `credential_env = "SSC_RESERVE_DB_URL"` (AX 전용 DB 역할 `ssc_ax`: 함수 실행 + 읽기 뷰만) |
| scope `ssc-reserve` | root = 서버 ID 목록, actions = §4.1의 `reserve.*` |
| scope `ssc-host` | actions에 확장분 추가, 데스크톱 root 추가(설정 후) |
| scope `ssc-slack-post` | `slack.conversation.open` 추가 |

### 4.6 비밀

| 이름 | 어디 | 만드는 사람 |
| --- | --- | --- |
| `SSC_WEBSITE_TOKEN` | 기존 (A17이 재사용) | — |
| `SSC_RESERVE_DB_URL` | AX `secrets.sops.env` | 운영진 (DB 가입 승인 후) |
| `SLACK_OIDC_CLIENT_ID/SECRET`, `SLACK_TEAM_ID`, `RESERVE_DB_URL`(웹 역할), `CSRF_SECRET` | Vercel 프로젝트 환경변수 (Production / Preview 분리) | 운영 계정 |

Slack 로그인은 **새 Slack 앱**(OIDC 전용, `openid profile`)을 추천한다. 기존 SSCAgent 앱(봇 권한)과 섞지 않는다. 버튼 클릭은 지금처럼 SSCAgent 앱(Socket Mode)이 받는다.

## 5. Slack ID ↔ Linux 계정 매핑 동기화

| 단계 | 내용 |
| --- | --- |
| 원본 | `config.local`의 `[server.accounts]` (키 = `sscNN`, 값 = Slack ID). 지금 A14·A15·`/server`가 쓰는 바로 그 표 (`ServerRules.accounts_of`, `owner_of`) |
| 읽기 | `a18_reserve_sync`가 설정에서 매핑과 `[server.operators]`를 읽음. Slack `users.info`로 각 사용자의 `deleted`·게스트 여부, 표시 이름 |
| 만들기 | `{members: [{slack_user_id, display_name, role, status}], accounts: [{server_id, linux_account, slack_user_id}]}` |
| 보내기 | `reserve.members.sync` → DB 함수 `sync_members(json)` 한 번 (한 트랜잭션). 함수가 전체를 맞추고(추가·갱신·삭제), `blocked`는 건드리지 않음 |
| 보호 | 지난번보다 매핑이 절반 넘게 줄면(`max_remove_ratio`) 거부하고 운영진 알림 (설정 파일 실수·빈 `config.local` 방지) |
| 사라진 사람 | `inactive` → DB 함수가 그 사람 세션 폐기. 미래 예약은 **취소하지 않고** 운영진에게 목록 알림 |
| 보내지 않는 것 | 비밀번호, SSH 키, UID, 홈 경로, 디스크 사용량 |
| 계정명을 보낼지 | 결정 대기: 계정명(`ssc07`) 또는 "연결됨"만 ([서버 예약 §6.3](SERVER_RESERVATION_DESIGN.md#63-서버-계정-매핑과-허용-목록-동기화)) |
| 웹이 읽는 법 | 웹은 DB의 **본인 행만** 읽는다. AX 설정·AX 서버에는 접근하지 않는다 |
| 수정 | 운영진이 서버의 `config.local`을 고친다(지금과 같음). 다음 동기화(최대 10분)에 반영 |

**Phase 3에서 반대 방향**: 예약 파일(`active.json`)에는 Slack ID 대신 **Linux 계정**을 쓴다. AX가 예약의 Slack ID를 같은 매핑으로 `sscNN`으로 바꿔 쓴다. 실행기는 계정 이름만 본다.

## 6. A14 모니터링과의 충돌 방지

| 충돌 | 지금 A14 | v2에서 |
| --- | --- | --- |
| 큰 계산 수 규칙 | `[server] big_jobs = 3` → 큰 계산 3개에서 알림("2까지") | 큰 계산을 **예약 안 / 예약 밖**으로 나눔. 예약 안의 큰 계산은 예약 엔진이 `max_concurrent`로 이미 제한하므로 세지 않음. 예약 밖 큰 계산만 기존 규칙으로 알림. 두 숫자(`big_jobs`, `max_concurrent`)가 다르면 운영진이 정리(결정 사항) |
| 계정 메모리 알림 | `account_mem_gib = 16` (계정 cgroup 억제 시작) | 예약 안의 작업이 그 계정의 예약 RAM보다 많으면 알림. Phase 3에서 예약 작업이 `ssc-reserved-*.slice`로 옮겨 가면, A14가 계정 사용량을 계산할 때 그 slice도 계정에 합산(계정 slice만 보면 예약 작업이 안 보임) |
| 알림 중복 | A14 스레드 | "예약 없는 큰 작업"·"예약보다 많이 씀"은 A14의 기존 `bigjobs` 알림 스레드에 단서로 붙이고 새 최상위 글을 만들지 않음 |
| 측정 두 번 | A14가 1분마다 `host.metrics.read` | A18 tick은 측정하지 않고 **A14의 최신 샘플**(`server.latest`, 10분 이내)을 써서 `server_status`를 기록 |
| 상태 판단 두 번 | A14가 과부하 알림 | `admission` 전환은 A18 tick 한 곳에서만. A14는 알림만, A18은 상태 변경만 |
| `/server` 명령 | 내 계정 사용량 | 내 예약(서버·시간·CPU/RAM)과 남은 시간을 함께 표시 (ephemeral) |
| A15 Q&A | 안내 문서로 답 | 부원용 예약 안내를 A15 문서 목록에 추가(선택). 예약 데이터 자체는 읽지 않음 |

## 7. 자원별 예약·실행 제한 연동 (Phase 3)

| 단계 | AX | 서버 (관리자) |
| --- | --- | --- |
| 예약 파일 | 1분마다 서버별 "지금·다음 30분 안에 시작하는 예약": `linux_account`, `reservation_id`(앞 8자), `cpu`, `ram_gib`, `starts_at`, `ends_at`, `admission`, `generated_at` | `/var/lib/ssc-reserve/` 관리자 소유, ssc30은 이 파일만 쓰기, 부원은 읽기 |
| 실행 | — | `ssc-comsol`/`ssc-run` → `sudo ssc-reserve-launch` → `systemd-run --uid=<계정> --slice=ssc-reserved-<id>.slice -p MemoryMax=<ram>G -p CPUQuota=<cpu×100>%` |
| 합계 상한 | — | `ssc-reserved.slice`: `MemoryMax = 예약 가능 RAM`, `CPUQuota = 예약 가능 CPU × 100%` |
| 계정 상한 | 건드리지 않음 | `user-UID.slice` 16/20 GiB **그대로** |
| 장애 | 파일 갱신 실패 → 운영진 알림 | 파일이 5분 넘게 오래되면 실행기는 보수 모드(작은 작업만) |
| 감시 | slice별 `memory.current`·`cpu.stat` → 예약량과 대조 | — |

용량 값의 원본은 DB `servers`이고, 서버의 `ssc-reserved.slice` 값은 관리자가 손으로 맞춘다. 둘이 다르면 AX가 매 회차 비교해 알린다(자동으로 서버 설정을 바꾸지 않는다).

## 8. 그 밖의 충돌 방지

| 위험 | 대응 |
| --- | --- |
| A13과 A17이 같은 저장소에 동시에 커밋 | A13은 Contents API(한 파일, sha 비교), A17은 ref fast-forward → 늦은 쪽이 실패하고 다음 회차에 재시도. 서로의 파일을 건드리지 않으므로 데이터 손상 없음 |
| A17 커밋 폭주 | 바뀐 게 없으면 커밋 0. 대량 삭제 보호 |
| AX 메모리 (서비스 `MemoryMax=2G`) | 이미지는 한 장씩 처리·해제, 20 MB 상한. A18은 작은 JSON만 |
| AX 재시작 중 알림 중복 | 모든 DM에 `once=`(예약 ID + 알림 종류) |
| AX 중단 | 웹의 예약·취소는 계속 동작. 노쇼·만료 처리가 늦어짐 → 만료는 `accept_offer`가 시각을 직접 보므로 늦은 수락은 여전히 거부. 웹에 "알림 지연" 배지(`server_status.measured_at`) |
| DB 연결 실패 | tick은 실패를 보고하고 다음 회차. 예약 파일은 마지막 것을 두고, 실행기가 오래된 파일을 보수적으로 다룸 |
| 수동 실행과 서버 실행 겹침 | 기존 위험(architecture §11). A17·A18도 손으로 돌리지 않는다 |

## 9. 네트워크 확인 (Phase 0)

- AX → Postgres(밖으로 5432/TLS): 학내망에서 외부 DB 포트가 막혀 있지 않은지 확인 (`curl`로는 안 되고 `psql` 또는 Python으로 시험). 막혀 있으면 공급자의 HTTP 드라이버로 대체 — A18 operation이 전부 "함수 하나 호출"이라 HTTP로도 같은 원자성.
- AX → 데스크톱(Tailscale SSH): 데스크톱 설정 후.
- 홈페이지 → AX: **없음** (설계상).

## 10. SPEC 위치

- `SPEC/ssc/A17-gallery.md` — **있음** (PR #47)
- `SPEC/ssc/A18-server-reserve.md` — A18 구현을 시작할 때 만든다: [서버 예약 설계](SERVER_RESERVATION_DESIGN.md)의 결정 표(단위, 용량, 정책, 대기열 정책, 매핑 동기화)
- `SPEC/ssc/README.md` 표에 A18 행 추가, `PLAN.md`에 라운드 5
