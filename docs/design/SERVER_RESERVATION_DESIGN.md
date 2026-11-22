# 서버 예약·대기열·자원 보호 설계 (Feature B · SSC-A18 제안)

- 상태: 설계안 · 2026-11-22 · 구현 전 (서버·코드 변경 없음, 서버에서 명령 실행 안 함)
- 결정됨 (사용자, 2026-11-22): 로그인 = **Slack** (+ 워크스페이스 확인) · 예약 DB = **설계 후 결정** (§8에 비교와 추천)
- 사용자 답: "노트북은 ssc30과 관련, 데스크톱은 아직 설정 전" → 아래 §2의 해석을 Phase 0에서 확인
- 함께 보기: [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [로드맵 Phase 2–4](IMPLEMENTATION_ROADMAP.md) · [전체 그림](ARCHITECTURE_OVERVIEW.md)

> **핵심 전제: 예약은 자원을 제한하지 않는다.** 웹에서 예약을 받는 것(Layer 1)과 실제로 CPU·메모리·GPU 사용을 묶는 것(Layer 2·3)은 별개의 일이고, 후자는 서버 관리자 권한이 필요하다. 이 문서는 둘을 나눠 설계한다.

## 1. 목표와 범위

부원들이 동아리 장비(노트북 1대, 데스크톱 1대)를 나눠 쓰면서 과부하·과열을 막는다.

- 홈페이지 `/ko/server`, `/en/server`: 현황, 예약·취소, 대기열 (부원만)
- Slack: 예약 시작·종료 알림, 대기열 순번 제안
- 서버: 예약과 실행 연결, 자원 상한, 감시, 과열 대응

## 2. 장비 현황 (확인된 것과 확인할 것)

### 2.1 Server A — 동아리 서버 (노트북으로 해석)

사용자 답 "노트북은 ssc30과 관련"을, **AX가 돌고 A14가 감시하는 그 기계**(Tailscale `100.108.250.99`, AX 문서에 이미 있는 주소)가 노트북이라는 뜻으로 해석했다. **Phase 0에서 확인한다.**

| 항목 | 알려진 값 | 근거 |
| --- | --- | --- |
| OS | Rocky Linux (RDP 바탕화면 제공) | AX `RESEARCH/contexts/ssc-guides/comsol-run.md:21-22` |
| CPU | 20코어 | AX `SPEC/ssc/A14-server-watch.md:8` |
| RAM | 62.3 GiB 실측 (안내문은 64GiB) | A14 PoC, `comsol-run.md:64` |
| GPU | 없음 | A14 l.8 |
| 접속 | Tailscale + SSH(22) + RDP(SSH 터널 3389), X11 | `comsol-run.md:10-13`, `member-access-*.md` |
| 계정 | `ssc01`~`ssc30` (부원별), `ssc30` = AX 실행 계정 | A14 l.20 |
| 이미 있는 자원 보호 | 계정별 cgroup 메모리: **16 GiB부터 억제, 20 GiB 상한** · 디스크 쿼터 20/25 GiB · `ssc-comsol` 실행기(코어 4개 기본, 디스크 거의 차면 새 실행 거부) · `ssc-memory request <GiB> <시간> "<사유>"`(20 GiB 초과 임시 승인) | `comsol-run.md:16-19, 62-78` |
| 운영 규칙(수동) | 큰 계산 1인 1개, 서버 전체 2개까지 "시간을 협의" — **자동 대기열 아님** | `comsol-run.md:67-68` |
| 감시 | A14: 1분 샘플, 메모리·디스크·큰 계산·계정 상한, Slack 알림, Notion 콕핏, `/server` | AX `routers/a14_server_watch.py` |
| 백업 | 외장/NAS 자동 백업 **없음** | `comsol-run.md:41` |
| 온도 센서 | **미확인** (A14는 읽지 않음) | AX `sngd_ax/provider/host.py` |
| 관리자 권한 | AX(ssc30)는 일반 계정. 관리자는 따로 있음(서버 알림 담당은 AX `[server.operators]`에 지정) | AX `docs/architecture.md` §2, A14 l.23 |

**노트북을 서버로 쓸 때의 위험**: 노트북은 냉각 여유가 작아 장시간 전 코어 부하에서 **스로틀링·과열**이 데스크톱보다 먼저 온다. 배터리 팽창, 덮개 닫힘 시 절전, 무선 연결 끊김(eduroam 점검, `comsol-run.md:98`)도 고려해야 한다. 그래서 이 설계에서 **온도 감시(Layer 4)와 과열 시 신규 실행 중단(Layer 5)은 노트북에서 필수**로 둔다.

### 2.2 Server B — 데스크톱 (설정 전)

아직 설정되지 않았으므로 **사양을 가정하지 않는다.** 설정할 때 권장:

- Server A와 같은 OS(Rocky Linux, 같은 메이저 버전)와 같은 계정 체계(`sscNN`), cgroup v2, systemd
- Tailscale로만 접속(공인 포트 없음), SSH 키 또는 비밀번호 정책은 Server A와 동일
- GPU가 있으면 NVIDIA 드라이버 + `nvidia-smi` (GPU 예약 단위 결정에 필요)
- `lm_sensors` 설치(온도), 디스크 쿼터, 같은 `ssc-comsol`·`ssc-memory` 도구 배포
- AX 감시를 받기 위한 **읽기 전용 수집 에이전트**(§7.1)

### 2.3 Phase 0 점검 목록 (관리자가 각 장비에서 실행, 결과에서 계정명·IP·키는 지우고 공유)

| 항목 | 명령 (읽기 전용) |
| --- | --- |
| OS·커널 | `cat /etc/os-release; uname -r` |
| CPU | `lscpu` (모델, 코어·스레드, 최대 클럭) |
| RAM·스왑 | `free -h; swapon --show` |
| GPU·VRAM | `lspci \| grep -i -E 'vga\|3d'; nvidia-smi` (있으면) |
| 디스크 | `lsblk -f; df -h; sudo repquota -s /home` |
| 노트북 여부·배터리 | `cat /sys/class/dmi/id/chassis_type; upower -e` |
| 온도 센서 | `sensors` (없으면 `ls /sys/class/thermal/; cat /sys/class/thermal/thermal_zone*/type`) |
| cgroup v2·위임 | `stat -fc %T /sys/fs/cgroup; cat /sys/fs/cgroup/cgroup.controllers; systemctl --version; cat /sys/fs/cgroup/user.slice/cgroup.subtree_control` |
| 계정별 상한 현황 | `systemctl show user-1002.slice -p MemoryHigh -p MemoryMax -p CPUQuotaPerSecUSec` (계정 하나 예시) |
| Docker·컨테이너 | `docker info 2>/dev/null \| head; podman --version` |
| SSH·RDP | `systemctl is-active sshd xrdp; ss -tlnp` (외부 공개 포트 확인) |
| 사용자·동시 접속 | `getent passwd \| awk -F: '$3>=1000'\| wc -l; who \| wc -l; loginctl list-sessions` |
| 실제 실행 프로그램 | `ps -eo user,comm,rss,etime --sort=-rss \| head -20` |
| 현재 감시 | A14 Notion 콕핏 / `/server` |
| 관리자 권한 보유자 | `getent group wheel` (보고서에는 인원수만) |
| 전원·절전 | `systemctl status sleep.target; cat /etc/systemd/logind.conf \| grep -i lid` |

**보고서에 넣지 않는 것**: 계정 비밀번호, SSH 키, 토큰, 개인별 계정 배정표, 실제 IP 전체 목록.

## 3. 다섯 계층

```mermaid
flowchart TB
  L1["Layer 1 · 예약 (웹)<br/>누가·언제·어느 서버·어떤 작업"]
  L2["Layer 2 · 실행 허가<br/>ssc-comsol / ssc-run 이 유효한 예약을 확인"]
  L3["Layer 3 · 자원 상한<br/>cgroup v2 · systemd slice · GPU 할당"]
  L4["Layer 4 · 감시<br/>A14 확장: CPU·RAM·GPU·온도·디스크·실행 시간"]
  L5["Layer 5 · 안전<br/>경고 → 신규 실행 중단 → 예약 일시 정지 → 관리자"]
  L1 -->|"예약 정보 (AX가 서버로 전달)"| L2
  L2 -->|"허가된 작업만, 상한과 함께 시작"| L3
  L3 --> L4
  L4 -->|"기준 초과"| L5
  L5 -.->|"예약 상태 변경·알림"| L1
```

| 계층 | 하는 일 | 강제력 | 필요한 권한 |
| --- | --- | --- | --- |
| 1 예약 | 시간 칸 확보, 충돌 방지, 대기열 | **없음** (약속일 뿐) | 웹 + DB |
| 2 실행 허가 | 예약 없는 큰 작업 시작을 거부 | 공식 실행기를 쓸 때만. 사용자가 직접 바이너리를 실행하면 우회 가능 → Layer 3의 계정 상한이 바닥을 지킨다 | 관리자가 실행기 배포 |
| 3 자원 상한 | 실행 중인 작업의 메모리·CPU·GPU를 묶음 | **강제** (커널) | 관리자 (`/etc/systemd`, sudoers 한 줄) |
| 4 감시 | 측정과 기록 | 없음 | 읽기 (일부 센서·쿼터는 root) |
| 5 안전 | 판단과 대응 | 신규 실행 중단은 자동, 기존 작업 정지는 **사람이** | 관리자 |

### 3.1 Layer 2 — 실행 허가

- 이미 있는 `ssc-comsol`(COMSOL 실행기)과 `ssc-memory request`(20 GiB 초과 신청)가 자연스러운 연결점이다.
- 실행기가 시작 전에 **로컬 예약 파일** `/var/lib/ssc-reserve/active.json`(AX가 1분마다 갱신, 관리자 소유, 부원은 읽기만)을 읽는다.
  - 지금 이 계정의 유효한 예약이 있으면 → 예약의 상한으로 시작 (Layer 3)
  - 없으면 → **작은 작업**(기본 상한 안: 코어 4개, 계정 cgroup 16/20 GiB)은 지금처럼 허용, **큰 작업**(`-np` 8 이상 또는 메모리 신청)은 거부하고 예약 페이지 주소를 보여준다
- 예약 파일을 읽지 못하면(AX 중단 등) **지금 규칙으로 동작**한다(예약 없이도 작은 작업 가능). 예약 시스템 장애가 서버 사용 전체를 막지 않게 한다.
- 인터넷 없이도 동작: 서버는 파일만 본다. 웹·DB에 직접 접속하지 않는다.

### 3.2 Layer 3 — 자원 상한 (실제 OS 확인 후 확정)

| 수단 | 쓰는 곳 | 비고 |
| --- | --- | --- |
| 계정 slice (`user-UID.slice` `MemoryHigh`/`MemoryMax`) | **이미 적용 중** (16/20 GiB) | 바닥. 예약과 무관하게 유지 |
| 예약 작업 scope: `systemd-run --scope -p MemoryMax=… -p CPUQuota=… -p AllowedCPUs=…` | 실행기가 예약 작업을 이 안에서 시작 | 계정 상한보다 큰 값(예: 32 GiB)은 **관리자 권한 실행기**(sudoers로 이 명령만 허용)가 시스템 slice `ssc-reserved.slice` 아래 만들어야 함 |
| `ssc-reserved.slice` 전체 상한 | 예약 작업 전부의 합 | 예: RAM의 75%, 코어의 80% — 시스템·AX·작은 작업 몫을 남김 |
| CPU 고정 (`AllowedCPUs`) | 큰 작업끼리 코어를 나눔 | 노트북 열 분산에도 도움 |
| GPU (데스크톱에 있으면) | `CUDA_VISIBLE_DEVICES` + GPU당 예약 1개 | 소비자 GPU는 MIG가 없어 **GPU 단위 예약**이 현실적 |
| Docker 자원 제한 | 지금 Docker 사용 흔적 없음 → **쓰지 않음** | Phase 0에서 확인 |
| 작업 큐 (Slurm 등) | 최종 목표 후보 (§4) | |

### 3.3 Layer 5 — 안전 정책 (자동으로 프로세스를 죽이지 않는다)

| 단계 | 조건 (추천 시작값, 실측 후 확정) | 자동 동작 | 사람 동작 |
| --- | --- | --- | --- |
| 주의 | CPU 패키지 온도 85°C 5분, 또는 메모리 85% 5분 (A14 기준) | Slack 운영 채널 알림 + 스레드에 상위 작업 | 확인 |
| 경고 | 온도 92°C 3분, 또는 메모리 93% | **신규 실행 중단**(예약 파일에 `admission: paused`), 새 예약 시작 보류, 예약자에게 "저장해 주세요" DM | 관리자가 판단 |
| 위험 | 하드웨어 스로틀링 지속, 또는 온도가 제조사 Tjmax 근처 | 위 + 관리자 멘션 | 관리자가 **해당 사용자와 연락 후** 일시 정지(`systemctl freeze` 또는 SIGSTOP) 또는 종료 결정 |
| 해소 | 기준 아래 10분 | 신규 실행 재개, 보류된 예약 시작 | — |

- 온도 기준은 CPU 모델의 Tjmax를 Phase 0에서 확인한 뒤 정한다. 위 숫자는 노트북 CPU 일반값에서 잡은 출발점일 뿐이다.
- **자동 종료(kill)는 하지 않는다.** 커널 OOM과 계정 `MemoryMax`(이미 있음)가 마지막 방어선이다.
- 일시 정지도 COMSOL 라이선스·네트워크 시간 초과로 계산을 잃을 수 있어서 **사람 결정**으로 둔다.
- 예약 시간이 끝난 작업: 자동 종료하지 않는다. 종료 15분 전·종료 시 DM, 다음 예약이 있으면 다음 사람과 운영진에게 알림. 계속 초과하면 다음 예약의 시작을 늦추고(자원이 없으므로) 운영진이 조정.

## 4. 서버 접근 모델 비교

| | A. 예약만 웹에서, 접속은 지금처럼 | B. 유효한 예약이 있어야 큰 작업 시작 | C. 중앙 작업 큐가 실행 관리 |
| --- | --- | --- | --- |
| 실제 사용량 제한 | **못 한다.** 예약 없이 접속해 큰 계산을 돌릴 수 있다. 계정 cgroup 상한(16/20 GiB)만 남는다 | 큰 작업은 예약된 시간·상한 안에서만. 작은 작업은 계정 상한 | 큐가 자원을 배정한 작업만 실행 |
| 부원 사용 방식 | 지금과 같음 | 지금과 거의 같음 (`ssc-comsol` 그대로, 큰 작업만 예약 필요) | 배치 제출로 바뀜. **COMSOL GUI(RDP) 사용과 맞지 않음** |
| 개발 난이도 | 낮음 (웹 + DB + Slack) | 중간 (실행기 수정, 예약 파일 동기화, sudoers 한 줄) | 높음 (Slurm 설치·설정 또는 자체 큐, 배치 COMSOL 안내) |
| 관리자 작업 | 없음 | 실행기 배포, slice 설정 | 큐 서비스 운영 |
| 우회 | 쉬움 | 실행기를 안 쓰면 가능 → 감시(Layer 4)가 "예약 없는 큰 작업"을 알림 | 어려움 |
| 추천 | **MVP** (Phase 2) | **목표** (Phase 3) | 수요가 커지면 (배치 계산 비중이 높아질 때) |

**MVP(A)의 한계를 부원 안내에 분명히 적는다**: "예약은 시간 약속이며 자원을 보장하지 않습니다. 실제 상한은 지금과 같습니다."

## 5. 예약 기능

### 5.1 화면 (`/[locale]/server`, 로그인 필요, `noindex`)

| 영역 | 내용 |
| --- | --- |
| 서버 현황 | Server A(노트북), Server B(데스크톱) 카드: **사용 가능 / 예약됨 / 사용 중 / 점검** · 지금 예약자(본인이면 상세, 남이면 "예약됨"만) · 다음 예약 시작 시각 · 측정 시각(5분 넘으면 "수집 중단") · 메모리·CPU·온도 막대(수치만, 계정명 없음) |
| 예약 | 날짜 → 서버 → 시작·종료(30분 단위) → 작업 유형(COMSOL GUI, COMSOL 배치, 기타 계산) → 예상 자원(코어, 메모리 GiB, GPU 여부) → 신청. 충돌하면 즉시 빈 시간 제안 |
| 내 예약 | 목록, 취소, 연장(뒤가 비고 대기자가 없을 때) |
| 대기열 | 원하는 시간대가 차 있으면 "대기 등록" (서버·시간 범위·필요 자원) |
| 운영진 화면 | 전체 예약 상세, 점검 시간 등록, 강제 취소(사유 필수), 우선 예약, 감사 기록 |

### 5.2 공정 사용 정책 (추천값과 근거 — **확정 아님**, 운영진 결정)

| 정책 | 추천 시작값 | 근거 |
| --- | --- | --- |
| 1회 최대 예약 | 낮(09–22시) **4시간**, 밤(22–09시) **12시간** | 낮에는 여러 사람이 짧게, 긴 계산은 밤으로. 30명 계정에 서버 2대 |
| 1인 동시 예약 수 | 앞으로의 예약 **2건**, 같은 시간 1건 | 지금 규칙 "큰 계산 1인 1개"(`comsol-run.md:67`)와 맞춤 |
| 서버당 동시 큰 작업 | Server A **2개** (지금 규칙) | `[server] big_jobs`와 같은 값, 실측 후 조정 |
| 예약 가능 기간 | **14일 앞**까지 | 장기 선점 방지 |
| 연장 | 끝나기 30분 전부터, 뒤가 비고 대기자 없을 때 최대 2시간씩 | 공정성 |
| 노쇼 | 시작 후 **20분** 안에 실행이 없으면(감시로 확인) 알림, **30분**에 자동 해제 → 대기자에게 | 감시 데이터로 판단 가능 |
| 장시간 예외 | 24시간 이상은 **운영진 승인**(`ssc-memory request`와 같은 승인 흐름) | 지금 20 GiB 초과 승인 절차 재사용 |
| 운영진 우선 | 일반 예약을 밀어내지 않는다. 운영진은 승인·점검 권한만 | 신뢰 |
| 긴급 점검 | 운영진이 점검 등록 → 겹친 예약자에게 즉시 DM, 대기열 맨 앞으로 재배치 제안 | |

### 5.3 대기열

```mermaid
stateDiagram-v2
  [*] --> waiting: 대기 등록
  waiting --> offered: 자리 생김 (취소·노쇼·조기 종료)
  offered --> booked: 수락 (Slack 버튼 또는 웹)
  offered --> waiting_next: 15분 응답 없음 / 거절
  waiting_next --> [*]: 다음 순번에게 제안, 이 사람은 대기 유지(1회) 또는 종료
  waiting --> expired: 원한 시간대가 지남
  booked --> [*]
```

- 순서: 등록 순(FIFO). 같은 사람은 서버당 대기 1건.
- 제안: Slack DM에 [수락] [거절] 버튼(AX의 `ssc_prep_ready` 버튼 패턴), 웹에도 같은 버튼.
- 수락 시간: 낮 **15분**, 밤(23–08시)에는 제안하지 않고 아침 8시에 제안(잠든 사람 건너뛰기 방지).
- 수락은 원자적: "그 칸이 아직 비어 있고 제안 대상이 이 사람"일 때만 예약 생성(§8.3). 늦은 클릭은 "이미 지났습니다".
- 한 번 응답 없음 → 대기 유지, 두 번 → 대기 해제(알림).

### 5.4 알림 (Slack, AX가 보냄)

| 때 | 받는 사람 | 방법 |
| --- | --- | --- |
| 예약 확정·취소 | 본인 | DM |
| 시작 10분 전 | 본인 | DM (접속 방법 링크) |
| 종료 15분 전 · 종료 | 본인 | DM (저장 안내, 연장 가능 여부) |
| 대기 순번 제안 | 대기자 | DM + 버튼 |
| 예약 없는 큰 작업 감지 | 운영진 | 운영 채널 (A14 스레드 방식, 계정명) |
| 점검 등록 | 겹친 예약자 | DM |
| 과열·과부하 | 운영진 (+ 해당 예약자) | 운영 채널 / DM |

## 6. 인증과 권한

### 6.1 방식 비교

| | A. GitHub OAuth | B. Slack OAuth (**선택**) | C. 별도 회원 가입 |
| --- | --- | --- | --- |
| 부원 보유 | 일부 (조직 미가입자 있음) | **전원** (`#snu-ssc-전체`) | 새로 만들어야 함 |
| 부원 자격 확인 | `SNU-SSC-Lab` 조직 멤버십 API (`read:org`) | ID 토큰의 `https://slack.com/team_id`가 SSC 워크스페이스인지 | 운영진이 수동 승인 |
| 알림과 같은 계정 | 아님 (Slack 매핑 필요) | **같음** (DM 바로 가능) | 아님 |
| 구현 | 쉬움 | 쉬움 (OpenID Connect) | 비밀번호 저장·재설정 등 부담 큼 |
| 개인정보 | GitHub 프로필 | Slack 사용자 ID·이름 | 이메일·비밀번호 |

### 6.2 Slack 로그인 흐름

1. "Slack으로 로그인" → Slack OIDC 인증(`openid`, `profile` scope만; 이메일 불필요).
2. 서버(Vercel 함수)가 코드 교환 → ID 토큰 검증(서명·`iss`·`aud`·만료).
3. **`https://slack.com/team_id` == SSC 워크스페이스 ID** 확인 (Slack 문서: [Sign in with Slack](https://docs.slack.dev/authentication/sign-in-with-slack/)). 값이 없거나 다르면 거부. 구현 전에 실제 토큰으로 클레임을 확인한다(문서상 선택 항목으로 표시된 SDK가 있음).
4. 게스트 계정 제외가 필요하면 AX가 `users.info`로 `is_restricted` 여부를 확인해 허용 목록을 동기화(선택).
5. 세션: 서명·암호화된 httpOnly·Secure·SameSite=Lax 쿠키, 12시간. 저장하는 것은 **Slack 사용자 ID, 표시 이름, 운영진 여부**만.
6. 운영진 판정: Slack 사용자 그룹(예: `@ssc-운영진`) 멤버이거나 AX `[server.operators]` 목록 → AX가 DB의 `organizers` 표로 동기화.

### 6.3 권한 분리

| 권한 | 주는 곳 | 비고 |
| --- | --- | --- |
| 예약 권한 | 웹 (Slack 로그인 + 워크스페이스) | 부원 누구나 |
| 서버 접속(SSH·RDP) | 서버 계정 (`sscNN`, 지금 방식) | **예약과 별개**. 예약이 접속 권한을 만들지 않는다 |
| 큰 작업 실행 | 실행기 + 예약 파일 (Phase 3) | Slack ID ↔ `sscNN` 매핑은 **AX `config.local`에만** (이미 `[server.accounts]` 존재). 웹 DB에는 넣지 않는다 |
| 상세 예약 보기 | 본인 + 운영진 | 다른 부원에게는 "예약됨"과 시간만 |
| 점검·강제 취소 | 운영진 | 사유와 함께 감사 기록 |

## 7. 감시 확장 (Layer 4)

| 지표 | Server A | Server B | 방법 |
| --- | --- | --- | --- |
| CPU 사용률·부하 | A14가 이미 부하(load) 읽음. 사용률 추가 | 수집 에이전트 | `/proc/stat` |
| RAM | A14 | 에이전트 | `/proc/meminfo`, cgroup |
| GPU 사용률·VRAM·온도 | 없음 | 있으면 | `nvidia-smi --query-gpu=… --format=csv` |
| CPU 온도 | **추가** | 추가 | `/sys/class/hwmon/*/temp*_input` 또는 `/sys/class/thermal` (root 불필요한 경우가 많음, Phase 0 확인) |
| 스로틀링 | 추가 | 추가 | `/sys/devices/system/cpu/cpu*/thermal_throttle/*` |
| 디스크 | A14 | 에이전트 | |
| 작업 실행 시간 | A14 (프로세스 경과 시간) | 에이전트 | |
| 배터리·전원 (노트북) | 추가 | — | `/sys/class/power_supply` (AC 분리 시 알림) |

### 7.1 원격 장비(데스크톱) 수집

AX의 `host` 공급자는 **자기 기계만** 읽는다(`sngd_ax/provider/host.py`). 데스크톱은 두 방법 중 하나:

- (추천) 데스크톱에 **읽기 전용 수집 스크립트**(systemd 타이머 1분)가 JSON을 만들고, AX가 Tailscale 안에서 SSH(전용 계정, 강제 명령 `command="cat /run/ssc-metrics.json"`)로 가져온다. 데스크톱에 새 포트를 열지 않는다.
- 데스크톱이 AX로 푸시: AX에 새 수신 엔드포인트가 필요해서 비추천.

## 8. 백엔드·데이터베이스 (결정 대기 — 비교와 추천)

### 8.1 제약

- 홈페이지는 Vercel(서버리스 함수), 지금은 DB·환경변수·인증이 없다.
- AX 서버는 **들어오는 포트가 없다.** GitHub 웹훅만 Tailscale Funnel로 받고, 그 수신기는 POST 전용·HMAC 검증·상태 코드만 돌려준다(AX `sngd_ax/runtime/server.py` PushServer). 웹이 실시간으로 AX에 질의하는 구조가 아니다.
- AX는 학내 서버라 정전·점검·eduroam 장애가 있다.

### 8.2 선택지

| | ① 관리형 Postgres + Vercel 함수 (**추천**) | ② AX SQLite + Funnel로 공개한 예약 API | ③ Notion DB를 예약 저장소로 |
| --- | --- | --- | --- |
| 구조 | 웹 → Vercel Route Handler → Postgres. AX는 **밖으로 나가는 연결**로 Postgres를 1분마다 읽고(알림·예약 파일), 상태를 씀 | 웹 → Vercel 함수 → (서명된 요청) → Funnel → AX 새 HTTP 서버 → SQLite | 웹 → Notion API |
| 중복 예약 방지 | DB 제약 `EXCLUDE USING gist (server_id WITH =, tstzrange(starts_at, ends_at) WITH &&)` → **동시에 눌러도 하나만 성공** | `BEGIN IMMEDIATE` + 겹침 검사 (SQLite는 쓰기 하나씩이라 안전) | **보장 못 함** (트랜잭션 없음) → 탈락 |
| 가용성 | 웹·DB는 클라우드. AX가 꺼져도 예약은 됨(알림만 늦음) | AX가 꺼지면 **예약 페이지도 멈춤** | Notion 장애·속도 제한 |
| 개발량 | 웹 API + 스키마. AX는 Postgres 읽기 공급자 추가 | AX에 새 HTTP 서버(GET/JSON, 인증) — 지금 PushServer로는 부족 | — |
| 보안 | DB 접속 문자열은 Vercel·AX 비밀에만. AX는 최소 권한 역할 | 학내 서버를 새로 인터넷에 노출(인증 있어도 공격면 증가) | Notion 토큰이 Vercel에 감 (A13 원칙 위반) |
| 비용 | 무료 등급으로 충분 (아래) | 0원 | 0원 |

무료 등급 (2026-11 확인, 가입 전 다시 확인):

| 서비스 | 무료 한도 | 주의 |
| --- | --- | --- |
| Neon | 프로젝트당 저장 약 0.5–1 GB, 월 컴퓨트 시간 한도, 5분 유휴 시 0으로 축소 ([Neon 문서](https://neon.com/docs/introduction/plans)). 문서마다 수치가 달라 가입 시 확인 | 첫 요청이 수백 ms 느릴 수 있음 |
| Supabase | DB 500 MB, 활성 프로젝트 2개, **1주 활동 없으면 일시 정지** ([Supabase 문서](https://supabase.com/docs/guides/platform/free-project-pausing)) | AX가 1분마다 읽으면 정지되지 않음 |
| Vercel Marketplace Postgres | Neon 기반, Vercel 프로젝트에 바로 연결 | 같은 Neon 한도 |

예약 데이터는 1년에 수천 행 수준이라 어느 쪽이든 한도의 1%도 쓰지 않는다. **새 서비스 가입은 비용 비교 후 사용자 승인**(규칙)이 필요하다.

### 8.3 스키마 초안 (선택지 ①)

```sql
create extension if not exists btree_gist;

create table servers (
  id text primary key,                       -- 'a-laptop', 'b-desktop'
  label_ko text not null, label_en text not null,
  status text not null default 'available'   -- available | maintenance
);

create table members (                       -- Slack 로그인한 사람 (최소 정보)
  slack_user_id text primary key,
  display_name text not null,
  is_organizer boolean not null default false,
  created_at timestamptz not null default now()
);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references servers(id),
  slack_user_id text not null references members(slack_user_id),
  during tstzrange not null,
  job_type text not null,                    -- comsol_gui | comsol_batch | other
  cores int, memory_gib int, gpu boolean not null default false,
  state text not null default 'booked',      -- booked | active | done | cancelled | no_show
  created_at timestamptz not null default now(),
  exclude using gist (server_id with =, during with &&) where (state in ('booked', 'active'))
);

create table waitlist (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references servers(id),
  slack_user_id text not null references members(slack_user_id),
  wanted tstzrange not null,
  state text not null default 'waiting',     -- waiting | offered | booked | expired | left
  offer_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table audit_log (                     -- 누가 무엇을 바꿨는지 (운영진 조치 포함)
  id bigserial primary key, at timestamptz not null default now(),
  actor text not null, action text not null, target uuid, detail jsonb
);
```

- 예약 확정 = `insert` 한 번. 겹치면 DB가 거부(배타 제약) → 화면에 "방금 다른 분이 예약했습니다" + 빈 시간 제안. 애플리케이션 수준의 "먼저 조회 후 삽입" 경쟁 조건이 없다.
- 1인 제한(동시 2건 등)은 같은 트랜잭션에서 `select … for update`로 본인 행을 잠그고 검사.
- 대기열 수락 = 한 트랜잭션에서 `waitlist` 상태 확인(`offered`, 만료 전, 본인) → 예약 삽입 → 상태 `booked`.
- 시각은 모두 `timestamptz`(UTC 저장), 화면·Slack은 KST.

### 8.4 예약과 실제 상태가 다를 때

| 불일치 | 감지 | 처리 |
| --- | --- | --- |
| 예약 없는 큰 작업 | A14 샘플 + 예약 대조 | 운영진 알림(계정명). MVP는 알림만 |
| 예약했는데 실행 없음 | 시작 후 20분 | 본인 DM → 30분에 노쇼 해제 |
| 예약 끝났는데 계속 실행 | 종료 시각 | DM, 다음 예약자·운영진 알림. **종료하지 않음** |
| 서버 꺼짐·수집 중단 | 샘플 5분 이상 없음 | 서버 상태 "점검(자동)", 새 예약 시작 알림 보류, 운영진 알림 |
| AX 중단 | 예약 파일·DB 갱신 시각 | 웹에 "알림 지연" 배지. 실행기는 기본 규칙으로 동작(§3.1) |
| DB와 AX 기록 차이 | AX가 매 회차 DB를 기준으로 다시 계산 | **DB가 진실의 원천**. AX 상태는 캐시 |

## 9. Claude API

필요 없다. 예약 충돌·대기열·알림·자원 판정은 모두 규칙 기반이고, 자원 제한은 OS가 한다. 선택 기능 "주간 서버 사용 요약"도 A12 주간 보고처럼 숫자 집계로 충분하다 → **넣지 않는다.**

## 10. 결정이 필요한 것

1. "노트북 = 동아리 서버(100.108.250.99)" 해석이 맞는지, 데스크톱 설정 일정과 GPU 유무
2. 예약 DB: ①(관리형 Postgres, 추천) / ② (AX SQLite) — ①이면 Neon·Supabase 중 선택과 가입 승인
3. 공정 사용 정책 §5.2의 시작값
4. MVP(모델 A)로 먼저 시작하고, Phase 3(모델 B, 관리자 작업 필요)을 언제 할지
5. 서버 관리자가 Phase 3에 필요한 작업(실행기 수정, `ssc-reserved.slice`, sudoers 한 줄, 온도 센서 확인)을 맡을 수 있는지
6. 게스트 Slack 계정을 예약에서 제외할지
7. 온도 경고 기준 (Phase 0 실측 후)
