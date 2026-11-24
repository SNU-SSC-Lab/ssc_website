# 서버 예약·대기열·자원 보호 설계 (Feature B · SSC-A18 제안)

- 상태: **Architecture Revision v2** · 2026-11-24 · 구현 전 (서버·코드 변경 없음, 서버에서 명령 실행 안 함). 구현 승인은 따로 받는다
- 확정 (사용자, 2026-11-24)
  - **인증**: Slack OAuth/OIDC 로그인 + 기존 Linux 서버 계정(`ssc01`~`ssc30`) 매핑 (§6)
  - **예약**: CPU/RAM 자원 기반 동시 예약 (Resource-Aware Concurrent Reservations) (§5). v1의 "서버당 한 예약"(`EXCLUDE USING gist (server_id WITH =, during WITH &&)`)은 **폐기**
  - **예약 DB**: PostgreSQL이 원본 (공급자 Neon / Supabase 선택과 가입은 승인 대기, §9)
- 이전 결정 (2026-11-22): 로그인 수단 = Slack. "노트북은 ssc30과 관련, 데스크톱은 아직 설정 전" → §2의 해석을 Phase 0에서 확인
- 함께 보기: [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [로드맵 Phase 0·2–4](IMPLEMENTATION_ROADMAP.md) · [전체 그림](ARCHITECTURE_OVERVIEW.md) · [홈페이지 조사 §6](WEBSITE_ARCHITECTURE_AUDIT.md#6-인증예약-엔진이-홈페이지에-더하는-요구사항-v2)

> **핵심 전제: 예약은 자원을 제한하지 않는다(Phase 2).** 이 문서는 세 가지 숫자를 끝까지 구분한다.
>
> | 이름 | 뜻 | 누가 정하나 | 어디에 |
> | --- | --- | --- | --- |
> | **물리 자원** | 기계가 가진 CPU·RAM | 하드웨어 | Phase 0 측정 → `servers.logical_cpus`, `total_ram_gib` |
> | **예약 가능 용량** | 예약에 나눠 줄 수 있는 몫 (물리 − 시스템 몫 − 예약 없는 작은 작업 몫) | 운영진 (Phase 0 후) | `servers.reservable_cpu`, `reservable_ram_gib` |
> | **예약량** | 겹치는 예약들이 잡은 CPU·RAM 합 | 예약 엔진 | `reservations` 합계 |
> | **실제 사용량** | 지금 프로세스가 쓰는 CPU·RAM | 커널, A14가 측정 | `server_status` |
> | **계정별 상한** | 계정 하나의 cgroup 메모리 상한 (지금 16 GiB 억제 / 20 GiB 최대) | 서버 관리자 (이미 적용) | 서버 `user-UID.slice` |
>
> 예약량 ≤ 예약 가능 용량 ≤ 물리 자원은 **예약 엔진이 보장**한다. 실제 사용량이 예약량 안에 머무는지는 Phase 3 실행기와 cgroup만 보장할 수 있다. 계정별 상한은 예약과 별개이며, 예약으로 없애거나 우회하지 않는다(§7.2).

## 1. 목표와 범위

부원들이 동아리 장비(노트북 1대, 데스크톱 1대)를 **CPU·RAM 단위로 나눠** 쓰면서 과부하·과열을 막는다. 같은 서버에서도 자원 합계가 남으면 여러 예약이 동시에 잡힌다.

- 홈페이지 `/ko/server`, `/en/server`: 서버 현황, 예약·취소·연장, 대기열 (로그인한 활성 부원만, §8)
- Slack: 예약 시작·종료 알림, 대기열 제안(DM 버튼)
- 서버: 예약과 실행 연결, 예약 자원 상한, 감시, 과열 대응 (Phase 3)

## 2. 장비 현황 (확인된 것과 확인할 것)

### 2.1 Server A — 동아리 서버 (노트북으로 해석)

사용자 답 "노트북은 ssc30과 관련"을, **AX가 돌고 A14가 감시하는 그 기계**(Tailscale `100.108.250.99`, AX 문서에 이미 있는 주소)가 노트북이라는 뜻으로 해석했다. **Phase 0에서 확인한다.**

| 항목 | 알려진 값 | 근거 |
| --- | --- | --- |
| OS | Rocky Linux (RDP 바탕화면 제공) | AX `RESEARCH/contexts/ssc-guides/comsol-run.md:21-22` |
| CPU | **논리 CPU 20개** (AX 문서의 "20코어"는 `os.cpu_count()` 값 = 논리 CPU). 물리 코어 수·SMT 여부는 **미확인** | AX `SPEC/ssc/A14-server-watch.md:8`, `sngd_ax/provider/host.py:144` |
| RAM | 62.3 GiB 실측 (안내문은 64GiB) | A14 PoC, `comsol-run.md:64` |
| GPU | 없음 | A14 l.8 |
| 접속 | Tailscale + SSH(22) + RDP(SSH 터널 3389), X11 | `comsol-run.md:10-13`, `member-access-*.md` |
| 계정 | `ssc01`~`ssc30` (부원별), `ssc30` = AX 실행 계정 | A14 l.20 |
| 이미 있는 자원 보호 | 계정별 cgroup 메모리: **16 GiB부터 억제(`MemoryHigh`), 20 GiB 상한(`MemoryMax`)** — "16GiB가 개인에게 예약되는 것은 아님" · 디스크 쿼터 20/25 GiB · `ssc-comsol` 실행기(코어 4개 기본, 디스크 거의 차면 새 실행 거부) · `ssc-memory request <GiB> <시간> "<사유>"`(20 GiB 초과 임시 승인) | `comsol-run.md:16-19, 62-78`, AX `PLAN.md:216` |
| 운영 규칙(수동) | 큰 계산 1인 1개, 서버 전체 2개까지 "시간을 협의" — **자동 대기열 아님** | `comsol-run.md:67-68`, AX `config.toml` `[server] big_jobs = 3`(3개에서 알림) |
| 감시 | A14: 1분 샘플, 메모리·디스크·큰 계산(8 GiB 이상 COMSOL)·계정 상한, Slack 알림, Notion 콕핏, `/server` | AX `routers/a14_server_watch.py`, `config.toml` `[routers.a14_server_watch]` |
| 백업 | 외장/NAS 자동 백업 **없음** | `comsol-run.md:41` |
| 온도 센서 | **미확인** (A14는 읽지 않음) | AX `sngd_ax/provider/host.py` |
| 관리자 권한 | AX(ssc30)는 일반 계정. 관리자는 따로 있음(서버 알림 담당은 AX `[server.operators]`에 지정) | AX `docs/architecture.md` §2, A14 l.23 |

**노트북을 서버로 쓸 때의 위험**: 노트북은 냉각 여유가 작아 장시간 전 코어 부하에서 **스로틀링·과열**이 데스크톱보다 먼저 온다. 배터리 팽창, 덮개 닫힘 시 절전, 무선 연결 끊김(eduroam 점검, `comsol-run.md:98`)도 고려해야 한다. 그래서 **온도 감시와 과열 시 신규 실행 중단은 노트북에서 필수**이고, 노트북의 예약 가능 CPU는 물리값보다 보수적으로 잡는다(§4.3).

### 2.2 Server B — 데스크톱 (설정 전)

아직 설정되지 않았으므로 **사양을 가정하지 않는다.** 예약 가능 용량도 설정 후 Phase 0 점검을 다시 해서 정한다. 설정할 때 권장:

- Server A와 같은 OS(Rocky Linux, 같은 메이저 버전)와 같은 계정 체계(`sscNN`), cgroup v2, systemd
- Tailscale로만 접속(공인 포트 없음), SSH 키 또는 비밀번호 정책은 Server A와 동일
- GPU가 있으면 NVIDIA 드라이버 + `nvidia-smi` (GPU 예약 단위는 이번 범위 밖, §5.1)
- `lm_sensors` 설치(온도), 디스크 쿼터, 같은 `ssc-comsol`·`ssc-memory` 도구 배포
- AX 감시를 받기 위한 **읽기 전용 수집 에이전트**(§10.1)
- 계정이 Server A와 다르게 배정될 수 있으므로 매핑은 **서버별**로 둔다(§6.3)

### 2.3 Phase 0 점검 목록 (관리자가 각 장비에서 실행, 결과에서 계정명·IP·키는 지우고 공유)

| 항목 | 명령 (읽기 전용) | 예약 엔진에 쓰는 값 |
| --- | --- | --- |
| OS·커널 | `cat /etc/os-release; uname -r` | |
| CPU | `lscpu` (모델, Socket·Core per socket·Thread per core, 최대 클럭), `nproc` | `physical_cores`, `logical_cpus` |
| RAM·스왑 | `free -g; swapon --show` | `total_ram_gib` |
| GPU·VRAM | `lspci \| grep -i -E 'vga\|3d'; nvidia-smi` (있으면) | `gpu` (표시만) |
| 디스크 | `lsblk -f; df -h; sudo repquota -s /home` | |
| 노트북 여부·배터리 | `cat /sys/class/dmi/id/chassis_type; upower -e` | |
| 온도 센서 | `sensors` (없으면 `ls /sys/class/thermal/; cat /sys/class/thermal/thermal_zone*/type`) | 온도 기준 |
| cgroup v2·위임 | `stat -fc %T /sys/fs/cgroup; cat /sys/fs/cgroup/cgroup.controllers; systemctl --version; cat /sys/fs/cgroup/user.slice/cgroup.subtree_control` | Phase 3 가능 여부 |
| 계정별 상한 현황 | `systemctl show user-1002.slice -p MemoryHigh -p MemoryMax -p CPUQuotaPerSecUSec` (계정 하나 예시) | 요청 상한(§5.6) |
| 시스템 몫 | (ssc30으로) `systemctl --user show ax-server.service -p MemoryMax` (AX는 2 GiB, AX `deploy/README.md:16,78`), 유휴 시 `free -g` | 예약 가능 용량 |
| 평소 사용량 | A14 지표 8일치의 메모리·부하 95백분위 (AX SQLite, 계정명 없이 합계만) | 예약 없는 작업 몫 |
| Docker·컨테이너 | `docker info 2>/dev/null \| head; podman --version` | |
| SSH·RDP | `systemctl is-active sshd xrdp; ss -tlnp` (외부 공개 포트 확인) | |
| 사용자·동시 접속 | `getent passwd \| awk -F: '$3>=1000'\| wc -l; who \| wc -l; loginctl list-sessions` | |
| 실제 실행 프로그램 | `ps -eo user,comm,rss,etime --sort=-rss \| head -20` | |
| 관리자 권한 보유자 | `getent group wheel` (보고서에는 인원수만) | |
| 전원·절전 | `systemctl status sleep.target; cat /etc/systemd/logind.conf \| grep -i lid` | |

**보고서에 넣지 않는 것**: 계정 비밀번호, SSH 키, 토큰, 개인별 계정 배정표(Slack ID ↔ `sscNN`), 실제 IP 전체 목록.

## 3. 다섯 계층

```mermaid
flowchart TB
  L1["Layer 1 · 예약 (웹 + Postgres)<br/>누가·언제·어느 서버·CPU 몇 개·RAM 몇 GiB"]
  L2["Layer 2 · 실행 허가<br/>ssc-comsol / ssc-run 이 유효한 예약을 확인"]
  L3["Layer 3 · 자원 상한<br/>예약별 systemd slice (CPUQuota · MemoryMax)"]
  L4["Layer 4 · 감시<br/>A14 확장: 실제 CPU·RAM·온도·디스크 · 예약 대조"]
  L5["Layer 5 · 안전<br/>경고 → 신규 실행 중단 → 예약 시작 보류 → 관리자"]
  L1 -->|"예약 정보 (AX가 서버로 전달)"| L2
  L2 -->|"허가된 작업만, 예약한 CPU·RAM으로 시작"| L3
  L3 --> L4
  L4 -->|"기준 초과"| L5
  L5 -.->|"admission 상태 변경·알림"| L1
```

| 계층 | 하는 일 | 강제력 | 필요한 권한 | Phase |
| --- | --- | --- | --- | --- |
| 1 예약 | 예약량 ≤ 예약 가능 용량 보장, 대기열 | **장부만** (실제 사용은 묶지 않음) | 웹 + DB | 2 |
| 2 실행 허가 | 예약 없는 큰 작업 시작을 거부 | 공식 실행기를 쓸 때만. 직접 실행하면 우회 가능 → 계정 상한이 바닥 | 관리자가 실행기 배포 | 3 |
| 3 자원 상한 | 예약 작업의 CPU·RAM을 예약값으로 묶음 | **강제** (커널) | 관리자 (`/etc/systemd`, sudoers 한 줄) | 3 |
| 4 감시 | 측정, 예약량과 실제 사용량 대조 | 없음 | 읽기 (일부 센서·쿼터는 root) | 2(기존 A14) · 3(확장) |
| 5 안전 | 판단과 대응 | 신규 실행·예약 시작 보류는 자동, 기존 작업 정지는 **사람이** | 관리자 | 2(알림) · 3(보류) |

## 4. 자원 모델

### 4.1 단위 (문서 전체 공통)

| 자원 | 단위 | 결정 근거 |
| --- | --- | --- |
| **CPU** | **논리 CPU** (`nproc`가 세는 하드웨어 스레드, 정수). 문서와 화면에서는 "CPU"라고 쓰고, 물리 코어를 말할 때만 "물리 코어"라고 쓴다 | ① cgroup v2 `cpu.max`·systemd `CPUQuota=`·`AllowedCPUs=`가 모두 논리 CPU 기준이라 Phase 3에서 예약값을 그대로 상한으로 옮길 수 있다 ② A14가 이미 `os.cpu_count()`(논리)로 표시한다 ③ 물리 코어 수는 아직 모른다 |
| **RAM** | **GiB** (정수, 2³⁰ 바이트). `MemoryMax=24G`의 `G`도 GiB | systemd·`free -g`와 같음 |
| 시간 | 30분 칸, 반열린 구간 `[시작, 종료)`, UTC 저장·KST 표시 | 10:00에 끝나는 예약과 10:00에 시작하는 예약은 겹치지 않는다 |

COMSOL 안내: SMT(하이퍼스레딩)가 켜진 기계에서는 COMSOL `-np`를 **물리 코어 수 이하**로 두는 것이 보통 빠르다. 그래서 예약 화면은 "CPU 8개 = 물리 코어 약 4개(SMT 켜짐일 때)"처럼 환산을 함께 보여 준다. SMT 여부는 Phase 0 `lscpu`로 확인한다.

### 4.2 서버별 값

| 값 | 필드 | 설명 |
| --- | --- | --- |
| Physical CPU Cores | `physical_cores` | 표시·안내용 (예약 계산에 쓰지 않음) |
| Logical CPU Threads | `logical_cpus` | 물리 상한 |
| Total RAM | `total_ram_gib` | 물리 상한 (`MemTotal` 내림) |
| Reserved CPU Capacity | `reservable_cpu` | **예약 가능 CPU** (≤ `logical_cpus`) |
| Reserved RAM Capacity | `reservable_ram_gib` | **예약 가능 RAM** (≤ `total_ram_gib`) |
| Maximum Concurrent Jobs | `max_concurrent` | 같은 순간 겹칠 수 있는 예약 수 |
| 예약 1건 범위 | `min_cpu`·`max_cpu`·`min_ram_gib`·`max_ram_gib` | 요청 검증 (§5.6) |
| Maintenance State | `maintenance` (+ `maintenance_windows` 표) | 점검 중·점검 예정 구간에는 예약 불가 |
| Admission State | `admission`: `open` · `paused` | 과열·장애 시 운영진 또는 AX가 `paused` |
| 확인 시각 | `capacity_verified_at` | Phase 0 점검 날짜. 비어 있으면 예약을 열지 않는다 |

### 4.3 예약 가능 용량 정하는 법 (값은 Phase 0 후 확정)

```
예약 가능 = 물리 − 시스템 몫(OS·AX·sshd·xrdp) − 예약 없는 작업 몫(작은 계산·편집·RDP 세션) − 노트북 열 여유
```

| | Server A 예시 (**확정 아님**) | 근거 |
| --- | --- | --- |
| 물리 | 논리 CPU 20, RAM 62 GiB | §2.1 |
| 시스템 몫 | CPU 2, RAM 6 GiB | AX `MemoryMax=2G` + OS·데스크톱 세션 |
| 예약 없는 작업 몫 | CPU 2, RAM 8 GiB | 작은 계산은 예약 없이 계속 허용(§7.1). A14 95백분위로 조정 |
| 열 여유 (노트북) | CPU 0–4 | 장시간 전 코어 부하 시 스로틀링. 온도 실측 후 |
| **예약 가능** | **CPU 16, RAM 48 GiB** | 사용자 예시와 같은 값 |
| 최대 동시 작업 | **2** (지금 수동 규칙) → 실측 후 3–4 검토 | `comsol-run.md:67-68` |
| Server B | **설정 후 결정** | §2.2 |

- 운영진이 용량을 **줄이면**, 이미 잡힌 미래 예약이 새 용량을 넘을 수 있다. 엔진은 자동 취소하지 않고, 넘는 예약 목록을 운영진에게 보여 준다. 운영진이 사유와 함께 조정한다(§5.4 `set_capacity`).
- **MVP(Phase 2)에서는 예약 없는 사용을 막지 않는다.** 그래서 "예약 가능 CPU 16 중 12 예약됨"은 장부상 숫자이고, 실제로 남은 자원과 다를 수 있다. 화면은 예약량과 실제 사용량을 **다른 막대로** 보여 준다(§8.1).

## 5. 예약 엔진 (Resource-Aware Reservation Engine)

### 5.1 승인 조건

새 예약(또는 연장한 구간, 대기 수락)은 요청 구간 `[s, e)`의 **모든 순간 t**에서 다음을 만족해야 한다.

```
Σ cpu(겹치는 예약 at t)     + 요청 cpu ≤ reservable_cpu
Σ ram_gib(겹치는 예약 at t) + 요청 ram ≤ reservable_ram_gib
count(겹치는 예약 at t)     + 1        ≤ max_concurrent
```

그리고 구간 전체에서:

- `servers.maintenance = false`, `admission = 'open'`, `capacity_verified_at`이 있음
- `[s, e)`가 어떤 `maintenance_windows`와도 겹치지 않음
- 사용자별 제한(§5.6)을 넘지 않음, 활성 부원이고 그 서버의 계정 매핑이 있음(§6.3)

"겹치는 예약"은 자원을 잡고 있는 상태(`held`, `booked`, `active`, §5.3)만 센다. GPU는 이번 범위에 넣지 않는다(Server A에 없음, Server B는 미정). GPU가 생기면 같은 방식으로 `gpu` 열과 용량을 더한다.

### 5.2 구간 검증 알고리즘 (경계 시점 스윕)

요청 시작 시점의 잔여량만 보면 안 된다. 예: 10–14시 요청, 지금 10시에는 CPU 4만 예약됐지만 12–13시에 CPU 10짜리 예약이 있으면 12시에 넘친다.

**관찰**: 반열린 구간들의 합은 계단 함수이고, 값이 **늘어나는 곳은 어떤 예약의 시작점뿐**이다. 따라서 `[s, e)` 안의 최댓값은 `s` 또는 `(s, e)` 안에 있는 기존 예약의 시작점에서 나온다. 끝나는 점은 값을 줄이기만 하므로 검사할 필요가 없다(반열린 구간이라 같은 시각에 끝나고 시작하는 예약은 겹치지 않는다).

```
fits(server, s, e, cpu, ram, exclude_id):
  O ← 같은 서버, 상태 ∈ {held, booked, active}, [start,end) ∩ [s,e) ≠ ∅, id ≠ exclude_id
  P ← {s} ∪ {o.start | o ∈ O, s < o.start < e}
  for t in P:
      A ← {o ∈ O | o.start ≤ t < o.end}
      if Σcpu(A)+cpu > cap_cpu or Σram(A)+ram > cap_ram or |A|+1 > max_concurrent:
          return (false, t, 부족한 자원)
  return true
```

- 복잡도 O(n²), n = 그 구간과 겹치는 예약 수(수십 건 이하). 시간순 정렬 후 누적합으로 O(n log n)도 가능하지만 이 규모에서는 읽기 쉬운 쪽을 택한다.
- 같은 함수가 "어디서 부족한지"(시각 `t`, CPU/RAM/동시 수)를 돌려줘서 화면이 "12:00–13:00에 RAM이 6 GiB 부족합니다" + 가능한 다른 시간을 제안한다.
- **연장**은 `exclude_id = 자기 자신`으로 새 구간 `[s, e')` 전체를 다시 검사한다(자기 자원을 두 번 세지 않게).
- SQL 형태(PL/pgSQL 안에서):

```sql
with o as (
  select starts_at, ends_at, cpu, ram_gib from reservations
  where server_id = p_server and state in ('held','booked','active')
    and during && tstzrange(p_start, p_end, '[)') and id is distinct from p_exclude
), pts as (
  select p_start as t
  union select starts_at from o where starts_at > p_start and starts_at < p_end
)
select pts.t, coalesce(sum(o.cpu),0) as cpu, coalesce(sum(o.ram_gib),0) as ram, count(o.*) as n
from pts left join o on o.starts_at <= pts.t and o.ends_at > pts.t
group by pts.t;          -- 각 경계 시점의 예약량; 한 행이라도 용량을 넘으면 거부
```

- **검증 테스트**: 무작위 예약 집합에 대해 이 함수의 결과를 "1분 단위로 모든 순간을 세는" 느린 기준 구현과 비교한다(속성 기반 테스트, §12).

### 5.3 예약 상태와 자원 반환

```mermaid
stateDiagram-v2
  [*] --> booked: 예약 확정 (reserve)
  [*] --> held: 대기열 제안 (offer) · 자원을 잠시 잡아 둠
  held --> booked: 수락 (accept_offer)
  held --> expired: 제안 시간 지남 / 거절
  booked --> active: 시작 시각 (AX)
  booked --> cancelled: 본인 취소
  booked --> force_cancelled: 운영진 취소 (사유 필수)
  active --> completed: 종료 시각 / 조기 종료(ends_at ← 지금)
  active --> no_show: 시작 후 30분 실행 없음 (AX)
  active --> force_cancelled: 운영진
  expired --> [*]
  cancelled --> [*]
  completed --> [*]
  no_show --> [*]
  force_cancelled --> [*]
```

| 상태 | 자원을 잡나 | 반환되는 때 |
| --- | --- | --- |
| `held` | **예** (`hold_expires_at`까지) | 수락 → `booked`(그대로 유지), 만료·거절 → 반환 |
| `booked`, `active` | 예 | 취소·노쇼·강제 취소 → 전체 반환. 조기 종료 → `ends_at`을 지금으로 줄여 **남은 구간만** 반환 |
| 나머지 | 아니오 | — |

- 자원 합계는 **따로 저장하지 않는다.** 늘 `reservations`의 잡는 상태 행에서 계산한다. 그래서 "취소했는데 합계가 안 줄었다" 같은 불일치가 구조적으로 생기지 않는다. 자원 반환 = 상태를 바꾸는 것뿐이다.
- 자원을 반환하는 모든 함수는 끝에 같은 서버의 대기열을 다시 평가한다(§5.7).

### 5.4 동시성과 원자성

여러 부원이 동시에 누르거나, 웹과 Slack 버튼이 동시에 눌려도 초과 예약이 생기면 안 된다.

| 방법 | 장점 | 단점 | 판단 |
| --- | --- | --- | --- |
| **서버 행 잠금** `select … from servers where id = $1 for update` → 검사 → 삽입 | 단순. 같은 서버의 쓰기만 줄 세우고, 다른 서버는 서로 막지 않음. 재시도 불필요 | **모든 쓰기 경로가 같은 잠금을 써야** 한다 | **추천** |
| Serializable 트랜잭션 | 잠금을 잊어도 DB가 충돌을 잡음 | 직렬화 실패 시 재시도 코드 필요, 서버리스에서 재시도 관리 번거로움 | 보조 수단으로 가능 |
| Advisory lock `pg_advisory_xact_lock(hashtext(server_id))` | 행 없이도 잠금 | 행 잠금과 효과 같음, 키 충돌·관리 규칙이 하나 더 생김 | 쓰지 않음 |
| DB 제약 (`EXCLUDE`) | 선언만으로 보장 | **합계 조건은 표현할 수 없다** (겹침 금지만 가능) — v1 방식, 폐기 | 쓰지 않음 |
| 자원 장부 (30분 칸마다 `slot_usage` 행 + `check (cpu_used <= cap)`) | 제약이 DB에 있어 잠금을 잊어도 초과 불가 | 칸 수만큼 행 갱신, 용량 변경·연장 때 장부 재계산, 장부와 예약 불일치 위험 | 대안 (행 잠금이 불안할 때) |

**추천 구현: 서버 행 잠금 + "함수로만 쓰기"**

1. 예약을 바꾸는 일은 전부 Postgres 함수 하나씩으로 만든다. 각 함수의 첫 문장이 `perform 1 from servers where id = p_server for update;` 이다.

   | 함수 | 호출자 | 자원 검사 |
   | --- | --- | --- |
   | `reserve(user, server, start, end, cpu, ram, job_type)` | 웹 | `fits` |
   | `extend(reservation, user, new_end)` | 웹 | `fits(exclude=자기)` |
   | `cancel(reservation, user)` / `cancel_waitlist(entry, user)` | 웹 | 반환만 |
   | `accept_offer(reservation, user)` · `decline_offer(…)` | 웹, AX(Slack 버튼) | 재검증 (§5.8) |
   | `offer_next(server)` (대기열 평가) | 위 함수들의 끝, AX tick | `fits` |
   | `mark_active` · `complete` · `mark_no_show` · `expire_offers` | AX | 반환만 |
   | `admin_change(reservation, …, reason)` · `force_cancel(…)` | 웹(운영진) | 변경이면 `fits` |
   | `set_capacity(server, …)` · `set_admission` · `add_maintenance` | 웹(운영진), AX(admission) | 넘치는 미래 예약 보고 |

2. **DB 역할 권한으로 강제한다.** 웹 역할(`ssc_web`)과 AX 역할(`ssc_ax`)에는 `reservations`·`waitlist`에 대한 `insert/update/delete` 권한을 **주지 않고**, 위 함수의 `execute` 권한만 준다(함수는 `security definer`, `search_path` 고정). 그래서 "어떤 경로가 잠금을 빼먹는" 일이 권한상 불가능하다. 마이그레이션 역할은 따로 둔다.
3. **안전망**: `reservations`에 지연 제약 트리거(`constraint trigger … deferrable initially deferred`)를 두어 커밋 직전에 바뀐 행의 서버에 대해 `fits`를 다시 돌린다. 함수 밖 경로가 생겨도(마이그레이션 실수 등) 초과 상태로는 커밋되지 않는다.
4. 함수 호출은 **SQL 한 문장**(`select reserve(…)`)이라 Vercel의 서버리스 드라이버(HTTP)로도 한 트랜잭션으로 끝난다. 대화형 트랜잭션을 웹 코드에서 열지 않는다.
5. 잠금 순서: 한 함수는 **서버 행 하나만** 잠근다(서버를 옮기는 운영진 변경은 서버 id 순서로 두 행을 잠근다) → 교착 없음.

### 5.5 예약 데이터베이스 (PostgreSQL)

```sql
create extension if not exists btree_gist;          -- 겹침 조회 인덱스용 (제약 아님)

create table servers (
  id text primary key,                               -- 'a-laptop', 'b-desktop'
  label_ko text not null, label_en text not null,
  physical_cores int, logical_cpus int not null, total_ram_gib int not null,
  reservable_cpu int not null, reservable_ram_gib int not null, max_concurrent int not null,
  min_cpu int not null default 1, max_cpu int not null,
  min_ram_gib int not null default 1, max_ram_gib int not null,
  maintenance boolean not null default false,
  admission text not null default 'open' check (admission in ('open','paused')),
  admission_reason text,
  capacity_verified_at timestamptz,                  -- null이면 예약을 열지 않음
  updated_at timestamptz not null default now(),
  check (reservable_cpu between 0 and logical_cpus),
  check (reservable_ram_gib between 0 and total_ram_gib),
  check (max_cpu <= reservable_cpu and max_ram_gib <= reservable_ram_gib)
);

create table maintenance_windows (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references servers(id),
  during tstzrange not null, reason text not null, created_by text not null
);

create table members (                                -- 허용 목록 (AX가 동기화, §6.3)
  slack_user_id text primary key,
  display_name text not null,
  role text not null default 'member' check (role in ('member','organizer')),
  status text not null default 'active' check (status in ('active','inactive')),
  blocked boolean not null default false,             -- 운영진이 웹에서 막음 (동기화가 덮어쓰지 않음)
  synced_at timestamptz not null, last_login_at timestamptz
);

create table member_accounts (                        -- Slack 사용자 → 서버별 Linux 계정 (AX가 동기화)
  server_id text not null references servers(id),
  linux_account text not null check (linux_account ~ '^ssc[0-9]{2}$'),
  slack_user_id text not null references members(slack_user_id),
  synced_at timestamptz not null,
  primary key (server_id, linux_account)
);

create table waitlist (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references servers(id),
  slack_user_id text not null references members(slack_user_id),
  wanted tstzrange not null,                          -- 원하는 시간 범위 (이 안의 duration만큼)
  duration interval not null,
  cpu int not null check (cpu > 0), ram_gib int not null check (ram_gib > 0),
  job_type text not null,
  state text not null default 'waiting'
    check (state in ('waiting','offered','booked','expired','cancelled','removed')),
  skipped_count int not null default 0,               -- 뒤 순번에게 먼저 제안된 횟수 (§5.7)
  no_response_count int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index one_wait_per_server on waitlist (server_id, slack_user_id) where state in ('waiting','offered');

create table reservations (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references servers(id),
  slack_user_id text not null references members(slack_user_id),
  starts_at timestamptz not null, ends_at timestamptz not null,
  during tstzrange generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  cpu int not null check (cpu > 0),                   -- 논리 CPU
  ram_gib int not null check (ram_gib > 0),           -- GiB
  job_type text not null check (job_type in ('comsol_gui','comsol_batch','other')),
  state text not null check (state in ('held','booked','active','completed','cancelled',
                                         'no_show','force_cancelled','expired')),
  hold_expires_at timestamptz,                        -- held일 때만
  waitlist_id uuid references waitlist(id),           -- 대기열에서 온 예약
  extended_count int not null default 0,
  idempotency_key text unique,                        -- 웹이 보낸 요청 키 (같은 요청 재전송 = 같은 결과)
  state_reason text, changed_by text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check ((state = 'held') = (hold_expires_at is not null))
);
create index reservations_live on reservations using gist (server_id, during)
  where state in ('held','booked','active');
create unique index one_offer_per_entry on reservations (waitlist_id) where state = 'held';

create table sessions (                               -- 웹 세션 (§6.4)
  id_hash bytea primary key,                          -- 쿠키 값의 SHA-256 (원문은 저장 안 함)
  slack_user_id text not null references members(slack_user_id),
  csrf_secret bytea not null,
  created_at timestamptz not null default now(), expires_at timestamptz not null,
  revoked_at timestamptz
);

create table server_status (                          -- AX가 1분마다 씀, 웹은 읽기만 (§8.1)
  server_id text primary key references servers(id),
  measured_at timestamptz not null,
  online boolean not null,
  cpu_percent real, load1 real, ram_used_gib real, cpu_temp_c real, throttled boolean,
  gpu jsonb                                           -- 있으면 {model, util, vram_used, temp}
);

create table audit_log (                              -- 누가 무엇을 바꿨는지
  id bigserial primary key, at timestamptz not null default now(),
  actor text not null, action text not null, target uuid, detail jsonb
);
```

- v1의 `exclude using gist (server_id with =, during with &&)`는 **삭제**했다. gist 인덱스는 겹침 **조회**를 빠르게 할 뿐, 제약이 아니다.
- 이중 예약 방지: (a) 같은 사람의 겹치는 예약 금지와 1인 한도는 `reserve` 안에서 검사, (b) 같은 대기 항목에 제안은 하나(`one_offer_per_entry`), (c) 같은 서버에 대기 하나(`one_wait_per_server`), (d) 같은 요청 재전송은 웹이 보내는 `Idempotency-Key`(예약 함수 인자, 24시간 유일)로 한 번만 처리.
- 자원 합계의 일관성: 합계를 저장하지 않으므로 맞출 대상이 없다(§5.3). 매일 AX가 "모든 서버·모든 경계 시점에서 예약량 ≤ 용량"을 검사하는 점검 쿼리를 돌리고, 어긋나면 운영진 알림(있어서는 안 되는 상황의 감지).
- 시각은 모두 `timestamptz`(UTC 저장), 화면·Slack은 KST. 30분 칸 정렬은 함수가 검사한다.

### 5.6 요청 범위와 사용자별 제한 (추천 시작값 — **확정 아님**, 운영진 결정)

| 정책 | 추천 시작값 | 근거 |
| --- | --- | --- |
| 예약 1건 CPU | 1 – 8 (Server A) | 예약 가능 16의 절반 → 최소 두 사람이 동시에 큰 계산 |
| 예약 1건 RAM | 1 – **20 GiB** (Server A, Phase 2) | **지금 계정 상한이 20 GiB**라 그보다 큰 예약은 Phase 2에서 실제로 쓸 수 없다(§7.2). 20 GiB 초과는 `ssc-memory request`처럼 **운영진 승인** 예약으로만 (Phase 3 실행기 필요) |
| 1회 최대 시간 | 낮(09–22시) **4시간**, 밤(22–09시) **12시간** | 낮에는 여러 사람이 짧게, 긴 계산은 밤으로 |
| 1인 앞으로의 예약 | **2건**, 같은 시간에는 서버를 통틀어 1건 | 지금 규칙 "큰 계산 1인 1개"(`comsol-run.md:67`) |
| 1인 대기 | 서버당 1건 | |
| 예약 가능 기간 | **14일 앞**까지 | 장기 선점 방지 |
| 연장 | 끝나기 30분 전부터, 최대 2시간씩, 하루 2번. 연장 구간에서 `fits` 통과 **그리고** 그 구간에 들어갈 수 있는 대기자가 없을 때 | 공정성 |
| 노쇼 | 시작 후 **20분** 안에 실행이 없으면(감시로 확인) DM, **30분**에 자동 해제 → 대기열 평가 | 감시 데이터로 판단 가능 |
| 장시간 예외 | 24시간 이상·RAM 20 GiB 초과는 **운영진 승인** | 지금 20 GiB 초과 승인 절차 재사용 |
| 운영진 우선 | 일반 예약을 밀어내지 않는다. 운영진은 승인·점검 권한만 | 신뢰 |
| 긴급 점검 | 점검 등록 → 겹친 예약자에게 즉시 DM, 운영진이 개별 조정(자동 취소 안 함) | |

### 5.7 대기열 (Resource-Aware Waitlist)

**등록**: `reserve`가 자원 부족으로 실패하면 화면이 "대기 등록"을 제안한다. 항목: 서버, 원하는 시간 범위(`wanted`)와 길이(`duration`), CPU, RAM, 사용자, 생성 시각, 상태. 원하는 범위는 "10–18시 중 4시간"처럼 넓게 줄 수 있다.

**재평가**: 자원을 반환하는 모든 함수(취소·조기 종료·노쇼·제안 만료·거절·강제 취소·용량 증가·점검 해제)의 끝에서 `offer_next(server)`를 같은 트랜잭션·같은 잠금 안에서 부른다. AX tick(1분)도 한 번씩 부른다(조용한 시간이 끝났을 때, 놓친 평가 보정). 평가는 "서버가 비었나"가 아니라 **그 대기자의 CPU·RAM·길이가 `wanted` 안 어딘가에 `fits` 하는지**를 본다(가장 이른 칸부터).

**정책 비교 (앞 순번 요청이 남은 자원보다 클 때)**

| | A. 엄격한 FIFO | B. 뒤 순번 먼저 제안 (백필) |
| --- | --- | --- |
| 동작 | 앞 순번이 들어갈 때까지 뒤 순번도 기다림 | 앞 순번 순위는 그대로 두고, 지금 들어가는 뒤 순번에게 먼저 제안 |
| 공정성 | 높음 (순서 = 등록 순) | 큰 요청(예: RAM 20 GiB)이 작은 요청들에 계속 밀릴 수 있음 |
| 활용률 | 낮음 (자원이 비어 있는데 아무도 못 씀) | 높음 |
| 예: 남은 RAM 8 GiB, 1번 대기 16 GiB, 2번 대기 4 GiB | 둘 다 대기 | 2번에게 제안, 1번은 1순위 유지 |

**추천: B + 기아 방지**

- 뒤 순번에게 먼저 제안할 때마다 앞 순번의 `skipped_count`를 1 올린다. **3회** 밀린 항목이 있으면 그 서버는 그 항목이 들어가거나 만료될 때까지 엄격한 FIFO(A)로 바뀐다.
- 앞 순번의 원하는 범위가 이미 지나간 경우는 밀린 것으로 세지 않는다.
- 이유: 동아리 서버는 작은 요청이 많고 자원이 비어 있는 시간이 아깝다. 다만 큰 계산을 하는 사람이 계속 밀리면 신뢰를 잃으므로 상한을 둔다.
- **최종 정책은 운영진 결정**이다. 설정값 `waitlist_policy = "fifo" | "backfill"`, `max_skips = 3`.

**제안**: 대상에게 `held` 예약을 만들어 자원을 잡아 두고(그동안 다른 사람이 웹에서 바로 가져가지 못함), AX가 Slack DM [수락]/[거절]을 보낸다(웹에도 같은 버튼). 수락 시간 **15분**. 밤(23–08시)에는 제안을 만들지 않고 아침 8시 tick에서 평가한다(잠든 사람이 건너뛰어지는 일 방지). 한 번 응답 없음 → 대기 유지, 두 번 → 대기 해제(알림).

**예상 가능 시간**: 지금 예약만 보고 계산한 "요청이 처음 들어가는 시각"(`earliest_fit`, 14일 안). 취소가 생기면 당겨지고, 새 예약은 대기열보다 먼저 들어올 수 없지만 앞 순번이 있으면 늦어질 수 있으므로 **"추정, 보장 아님"**으로 표시한다.

### 5.8 수락 경쟁 방지

Slack DM 버튼(AX가 받음)과 웹 버튼이 동시에 눌리거나, 같은 버튼이 두 번 눌리거나, 대기 취소와 수락이 동시에 와도 결과는 하나다.

`accept_offer(reservation_id, slack_user_id)` 한 트랜잭션:

1. 서버 행 `for update` (취소·다른 수락·만료 처리와 줄 세움)
2. 그 예약 행을 `for update`로 읽음
3. 검사: `slack_user_id`가 본인인가 · `state = 'held'`인가 · `hold_expires_at > now()`인가 · 그 사이 생긴 점검·`admission paused`·용량 감소가 없는가(`fits(exclude=자기)`로 **재검증**)
4. 통과 → `state = 'booked'`, `hold_expires_at = null`, 대기 항목 `booked`, `audit_log`
5. 이미 `booked`이고 본인이면 → **같은 성공 응답**(두 번째 클릭은 아무것도 만들지 않음)
6. `expired`/`cancelled`이면 → "제안 시간이 지났습니다"

예약은 새로 만드는 것이 아니라 **이미 있는 `held` 행의 상태를 바꾸는 것**이라 두 번 눌러도 예약이 두 개 생길 수 없다. 만료 처리(`expire_offers`, AX)와 동시에 오면 잠금 순서대로 하나만 이긴다. 수락 시점 검사 3이 만료 시각을 직접 보므로 만료 처리가 늦게 돌아도 늦은 수락은 거부된다.

### 5.9 알림 (Slack, AX가 보냄, `once=`로 한 번만)

| 때 | 받는 사람 | 방법 |
| --- | --- | --- |
| 예약 확정·취소·운영진 변경 | 본인 | DM (예약한 CPU·RAM 포함) |
| 시작 10분 전 | 본인 | DM (접속 방법, 본인 계정 `sscNN`, Phase 2에서는 "자원은 보장되지 않습니다") |
| 종료 15분 전 · 종료 | 본인 | DM (저장 안내, 연장 가능 여부) |
| 대기 제안 | 대기자 | DM + 버튼 |
| 예약 없는 큰 작업 · 예약보다 많이 쓰는 작업 | 운영진 | 운영 채널 (A14 스레드 방식, 계정명) |
| 예약 종료 후에도 실행 중 + 다음 예약 있음 | 본인, 다음 예약자, 운영진 | DM / 운영 채널 (**종료하지 않음**) |
| 점검 등록 | 겹친 예약자 | DM |
| 과열·과부하·`admission paused` | 운영진 (+ 진행 중인 예약자) | 운영 채널 / DM |

## 6. 인증과 권한 (확정: Slack OIDC + 서버 계정 매핑)

### 6.1 방식 (확정)

- Slack OpenID Connect ("Sign in with Slack"), `openid profile` scope만 (이메일 불필요)
- SSC Slack 워크스페이스 확인 + **별도 허용 목록**(활성 부원) 확인
- 내부 사용자 식별자 = Slack 사용자 ID (`U…`)
- 서버 계정 = 기존 `ssc01`~`ssc30`. 웹사이트는 SSH·Linux 비밀번호를 **받지도 보내지도 않는다**
- 별도 회원가입 없음

v1의 GitHub OAuth·자체 가입 비교는 결정이 끝났으므로 지웠다(사유: 부원 전원 보유, 알림과 같은 계정, 비밀번호 저장 부담 없음).

### 6.2 로그인 흐름

```mermaid
sequenceDiagram
  participant B as 브라우저
  participant W as 홈페이지 (Vercel Route Handler)
  participant S as Slack OIDC
  participant D as 예약 DB
  B->>W: GET /auth/slack/login?next=/ko/server
  W->>B: 302 Slack 인증 페이지 (state, nonce) + __Host-ssc_oauth 쿠키(10분)
  B->>S: 로그인·동의
  S->>B: 302 /auth/slack/callback?code&state
  B->>W: callback
  W->>W: ① state == 쿠키 값 (아니면 거부)
  W->>S: ② code → 토큰 교환 (client secret, 서버에서만)
  W->>W: ③ ID 토큰 검증: 서명(JWKS) · iss · aud=client_id · exp · nonce
  W->>W: ④ team_id == SSC 워크스페이스
  W->>D: ⑤ members: status=active, blocked=false 인가
  W->>D: ⑥ 세션 생성 (sessions), last_login_at
  W->>B: 302 next (경로 허용 목록만) + __Host-ssc_session 쿠키
  Note over W: Slack access token은 저장하지 않고 버림
```

1. 사용자가 "Slack으로 로그인" 선택 → `state`(32바이트 무작위)와 `nonce`를 만들어 짧은 쿠키 `__Host-ssc_oauth`(HttpOnly, Secure, SameSite=Lax, 10분)에 넣는다.
2. Slack에서 인증 → 콜백.
3. `state`를 쿠키와 비교 → 토큰 교환(서버에서만) → **ID 토큰 서명·`iss`·`aud`·`exp`·`nonce` 검증**(Slack 문서 [Sign in with Slack](https://docs.slack.dev/authentication/sign-in-with-slack/)의 JWKS·issuer 값을 구현 때 확인).
4. `https://slack.com/team_id` 클레임이 SSC 워크스페이스 ID인지 확인. 값이 없으면 거부(실제 토큰으로 클레임 존재를 Phase 2 시작 때 확인).
5. **워크스페이스 소속만으로는 들어오지 못한다.** `members`에 `status = 'active'`, `blocked = false`인 행이 있어야 한다(§6.3). 게스트(`is_restricted`)는 동기화 단계에서 빠진다.
6. 세션 발급(§6.4).
7. 화면은 그 사용자의 **서버별 계정 매핑**을 보여 주고, 없는 서버는 "계정 연결 필요 — 운영진에게 문의"로 표시한다. 매핑이 없는 서버에는 `reserve`가 `ACCOUNT_NOT_MAPPED`로 거부한다.

### 6.3 서버 계정 매핑과 허용 목록 동기화

**현재 AX 설정 (읽어서 확인)**

- `consumers/ssc/config.toml:226`: `# [server.accounts] ssc02 = "U..."  # config.local: account -> Slack user (from 계정배정)` — 키가 **Linux 계정**, 값이 Slack 사용자 ID. 실제 값은 Git 밖 `config.local.toml`에만 있다.
- `consumers/ssc/server.py:121` `ServerRules.accounts_of(user_id)`(한 사람의 계정 목록), `owner_of(account)`. A14·A15·`/server`가 이미 이 매핑으로 "본인 것만" 보여 준다.
- `[server.operators]` = 서버 알림 담당(운영진) 이름 → Slack ID.
- 지금 매핑은 **서버 하나**(Server A) 기준이다.

**설계**: 원본은 AX `config.local`, 예약 DB는 **복사본**. 웹사이트는 AX 설정을 읽지 않는다.

```mermaid
flowchart LR
  CL["AX config.local<br/>[server.accounts] · [server.operators]<br/>(+ 서버 B 매핑, 허용 추가 목록)"] --> SYNC["a18_reserve_sync (10분)<br/>Slack users.info: 게스트·비활성 제외"]
  SYNC -->|"함수 sync_members(...) 하나 · AX DB 역할"| DB[("members · member_accounts")]
  DB -->|"본인 행만"| WEB["/server 화면"]
  ADMIN["운영진"] -.->|"매핑 수정 = 서버의 config.local 수정"| CL
  ADMIN -.->|"웹: blocked 켜기/끄기만"| DB
```

| 항목 | 설계 |
| --- | --- |
| 방향 | **AX → DB 한 방향.** AX가 밖으로 나가는 연결로 `sync_members(json)` 함수를 부른다(§5.4와 같은 "함수로만 쓰기") |
| 허용 목록 (`members.status = active`) | `[server.accounts]`에 계정이 있는 Slack 사용자 ∪ `[server.operators]` ∪ (선택) `[server.members]` 추가 목록. Slack `users.info`로 `deleted`·`is_restricted`·`is_ultra_restricted`이면 `inactive` |
| 운영진 (`role = organizer`) | `[server.operators]` (+ 선택: Slack 사용자 그룹) |
| 서버별 매핑 | `[server.accounts]`는 Server A. Server B가 생기면 `[server.b.accounts]` 같은 서버별 표(AX 설정 형식은 A18 구현 때 확정) |
| 사라진 매핑 | DB에서 지움. 그 사람의 미래 예약은 **유지**하고 운영진에게 알림(자동 취소 안 함). 한 번에 50% 넘게 사라지면 동기화를 거부하고 알림(설정 실수 방지, 갤러리 대량 삭제 보호와 같은 생각) |
| 비활성화 | 동기화로 `inactive` 또는 운영진이 웹에서 `blocked = true` → 그 사람의 **세션을 즉시 폐기**(`sessions.revoked_at`), 새 예약·수락 거부 |
| 조회 | 일반 부원: **본인 행만**(`where slack_user_id = 세션 사용자`). 전체 목록 API 없음. 운영진: 전체 보기(감사 기록) |
| 수정 | **운영진만**, 그리고 원본(`config.local`)에서만. 웹 운영진 화면은 매핑을 **읽기 전용**으로 보여 주고 `blocked`만 바꾼다 |
| 누락 | 예약 확정 거부 + "이 서버에 연결된 계정이 없습니다. 운영진에게 문의하세요" (Slack 운영진 링크) |
| 저장하지 않는 것 | Linux 비밀번호, SSH 키, UID, 홈 경로 |
| Git | 매핑은 어떤 저장소에도 커밋하지 않는다. 시드·테스트는 가짜 값(`ssc99`, `U000TEST`)만 |

**v1과 달라진 점·남는 쟁점**: v1은 "매핑은 AX `config.local`에만, 웹 DB에는 넣지 않는다"였다. v2는 "매핑 누락 시 예약 거부"와 "본인 계정 조회"를 위해 **매핑 복사본을 DB에 둔다.** 그만큼 클라우드 DB에 개인과 계정의 연결이 생긴다. 줄이는 방안: `member_accounts`에 계정명 대신 "연결됨" 여부만 두고, 계정명은 AX의 DM에서만 보여 주는 방식(본인 계정 조회는 Slack `/server`로). **운영진 결정 사항**(§13).

### 6.4 세션 보안

| 항목 | 설계 |
| --- | --- |
| 쿠키 | `__Host-ssc_session` = 32바이트 무작위(opaque). `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, Domain 없음(`__Host-` 접두사 조건). DB에는 SHA-256만 저장 |
| 서버 측 세션 | `sessions` 표. 매 요청마다 세션 행 + `members.status/blocked` 확인 → 비활성화·로그아웃이 **즉시** 반영 (서명 쿠키만 쓰는 방식은 폐기 전까지 유효해서 택하지 않음) |
| 만료 | 절대 12시간, 유휴 2시간. 만료되면 로그인 페이지로 (진행 중이던 신청 내용은 화면에만 남김) |
| 로그아웃 | `POST /auth/logout` (CSRF 검사) → 세션 행 폐기 + 쿠키 삭제 |
| CSRF | ① 쓰기는 `POST`/`PATCH`/`DELETE`만, `GET`은 아무것도 바꾸지 않음 ② `SameSite=Lax` ③ Route Handler에서 `Origin`(없으면 `Referer`)이 사이트 주소와 같은지 검사 — Next의 Server Actions는 Origin/Host 비교를 스스로 하지만(`node_modules/next/dist/docs/01-app/02-guides/data-security.md:540`) **Route Handler는 하지 않으므로 직접** ④ 세션별 CSRF 토큰(`csrf_secret`로 만든 HMAC)을 `x-csrf-token` 헤더로 요구 |
| OAuth 보안 | `state`(CSRF), `nonce`(재사용 방지), `next`는 사이트 내부 경로 허용 목록만(열린 리디렉션 방지) |
| 토큰 최소 보관 | Slack access token·ID 토큰은 검증 후 **버린다.** 웹은 Slack API를 부르지 않는다(DM·사용자 정보는 AX 몫). 저장: Slack ID, 표시 이름, 마지막 로그인 시각 |
| 관리자 권한 분리 | 역할은 쿠키가 아니라 **매 요청 DB**에서 읽음. 운영진 API는 경로(`/api/admin/*`)와 검사를 분리, 모든 운영진 조치는 `audit_log`(행위자·사유). 운영진 조치 전 재로그인(세션 30분 이내)은 선택 |
| 실패 처리 | 화면에는 한 가지 문구 "로그인할 수 없습니다. SSC Slack 부원 계정인지 확인하고, 계속되면 운영진에게 문의하세요" + 짧은 오류 코드. 이유(다른 워크스페이스·비활성·검증 실패)는 서버 로그에만, 토큰·코드 값은 로그에 남기지 않음. 콜백은 IP당 분당 횟수 제한 |
| 페이지 | `/[locale]/server`는 `noindex`, `Cache-Control: private, no-store` |
| 비밀 | `SLACK_OIDC_CLIENT_ID/SECRET`, `RESERVE_DB_URL`(웹 역할)은 Vercel 환경변수(Production / Preview 분리). 세션은 DB라 별도 서명 키가 필수는 아님(CSRF HMAC 키 `CSRF_SECRET` 하나) |

### 6.5 권한 분리

| 권한 | 주는 곳 | 비고 |
| --- | --- | --- |
| 로그인 | Slack OIDC + 워크스페이스 + 허용 목록 | 워크스페이스만으로는 안 됨 |
| 예약 | 로그인 + **그 서버의 계정 매핑** | 매핑 없으면 거부 |
| 서버 접속(SSH·RDP) | 서버 계정 (`sscNN`, 지금 방식) | **예약과 별개**. 예약이 접속 권한을 만들지 않는다 |
| 큰 작업 실행 | 실행기 + 예약 파일 (Phase 3) | 실행기는 Linux 계정으로 예약을 찾는다(AX가 매핑으로 변환해 예약 파일에 기록) |
| 상세 예약 보기 | 본인 + 운영진 | 다른 부원에게는 "예약됨"·시간·CPU/RAM 합계만 (이름 없음) |
| 매핑 보기 | 본인 것만 / 운영진 전체 | |
| 매핑 수정 | 운영진 (원본 `config.local`) | |
| 점검·강제 취소·용량 변경·차단 | 운영진 (웹) | 사유와 함께 감사 기록 |

## 7. 서버 실행 제한 (Enforcement)

### 7.1 Phase 2 — Reservation MVP: OS 상한을 바꾸지 않는다

- 예약과 대기열만 관리한다. **실제 CPU·RAM 상한은 지금과 같다**(계정별 16/20 GiB, `ssc-comsol` 기본 4코어).
- 홈페이지·DM·부원 안내에 고정 문구: "예약은 자원 사용 약속입니다. 지금은 서버가 예약한 CPU·RAM을 강제하거나 보장하지 않으며, 계정별 메모리 상한(20 GiB)은 그대로입니다."
- 예약 없는 작은 작업은 계속 허용(예약 가능 용량 밖의 "예약 없는 작업 몫", §4.3).
- 감시(A14)는 예약량과 실제 사용량을 **대조만** 하고 알린다(§10).

### 7.2 Phase 3 — Enforcement: 예약한 CPU·RAM으로 실행

| 수단 | 쓰는 곳 | 비고 |
| --- | --- | --- |
| 계정 slice (`user-UID.slice` `MemoryHigh 16G`/`MemoryMax 20G`) | **이미 적용 중**, 그대로 둔다 | 예약 없는 모든 사용의 바닥. 제거·완화하지 않는다 |
| `ssc-reserved.slice` (시스템 slice) | 예약 작업 전체의 부모 | `MemoryMax = reservable_ram_gib`, `CPUQuota = reservable_cpu × 100%` → 예약 작업 합계가 예약 가능 용량을 넘을 수 없음 |
| 예약별 slice `ssc-reserved-<예약ID 앞 8자>.slice` | 예약 하나 | `MemoryMax = ram_gib`, `MemoryHigh = ram_gib의 90%`, `CPUQuota = cpu × 100%`. `AllowedCPUs`(코어 고정)는 기본 끔(조각화), 노트북 열 분산이 필요하면 검토 |
| 관리자 권한 실행기 `ssc-reserve-launch` | `ssc-comsol`/`ssc-run`이 예약이 있을 때 부름 | root 소유, sudoers에 **이 명령 하나만** `NOPASSWD`. 예약 파일에서 "이 계정의 지금 유효한 예약"을 찾아 `systemd-run --uid=<계정> --slice=ssc-reserved-….slice -p …`로 시작. 사용자가 상한 값을 고를 수 없음 |
| GPU | 이번 범위 밖 | Server B에 GPU가 있으면 `CUDA_VISIBLE_DEVICES` + GPU 단위 예약을 따로 설계 |

**계정 상한과의 충돌 (중요)**

- 예약 작업은 사용자가 그냥 실행하면 `user-UID.slice` 안에서 돈다. 그러면 **24 GiB를 예약해도 계정 `MemoryMax` 20 GiB에 걸려** 그대로는 실행할 수 없다. 예약만으로 계정 상한을 우회하지 못한다.
- 그래서 20 GiB를 넘는 예약은 **관리자 권한 실행기 + 별도 slice**(위 표)가 있어야만 의미가 있다. 실행기가 없는 Phase 2에서는 예약 1건 RAM 상한을 20 GiB로 둔다(§5.6).
- 예약 작업이 `ssc-reserved-…slice`로 옮겨 가도 **같은 계정의 다른 프로세스**(RDP 세션, 작은 계산)는 여전히 계정 slice(20 GiB) 안에 있다. 즉 한 사람이 최대 "예약 RAM + 20 GiB"를 쓸 수 있다. 이것을 막으려면 계정 상한을 예약 중에 낮추는 등 **기존 상한을 바꾸는 일**이 필요하므로 이 설계는 하지 않는다 → 감시로 알림, 운영진 결정 사항(§13).
- 기계 전체로 보면 `ssc-reserved.slice`(예약 가능 용량) + 예약 없는 사용(계정당 20 GiB × 접속자 수)이 물리 RAM을 넘을 수 있다. 지금도 같은 상황이다(30계정 × 20 GiB ≫ 62 GiB). 예약 없는 사용 전체에 상한(`user.slice` `MemoryMax`)을 거는 것은 **새 전역 제한**이므로 관리자 결정 사항으로만 남긴다.
- COMSOL GUI(RDP)는 데스크톱 세션 scope 안에서 시작되어 예약 slice로 옮기기 어렵다 → Phase 3의 예약 실행은 **배치 실행**부터, GUI 예약은 계정 상한 안(≤ 20 GiB)에서만 지원. Phase 3 시작 때 시험으로 확인.

**실행기가 예약 파일을 읽는 법**: `/var/lib/ssc-reserve/active.json`(AX가 1분마다 갱신, 관리자 소유, 부원 읽기만) — 서버별로 지금·곧 시작하는 예약의 `linux_account`, `cpu`, `ram_gib`, `starts_at`, `ends_at`, `admission`. Slack ID는 넣지 않는다.

- 유효한 예약 있음 → 예약 slice로 시작
- 없음 → **작은 작업**(지금 기본: 코어 4개, 계정 상한 안)은 허용, **큰 작업**(`-np` 8 이상 또는 메모리 신청)은 거부하고 예약 페이지 주소 표시
- 파일이 없거나 오래됨(AX 중단, 5분 이상) → **지금 규칙으로 동작**(작은 작업 허용, 큰 작업은 "예약 확인 불가, 운영진 문의"). 예약 시스템 장애가 서버 사용 전체를 막지 않게 하되, 상태가 불명확할 때 큰 작업은 보수적으로 막는다
- 인터넷 없이도 동작: 서버는 파일만 본다. 웹·DB에 직접 접속하지 않는다

### 7.3 안전 정책 (자동으로 프로세스를 죽이지 않는다)

| 단계 | 조건 (추천 시작값, 실측 후 확정) | 자동 동작 | 사람 동작 |
| --- | --- | --- | --- |
| 주의 | CPU 패키지 온도 85°C 5분, 또는 메모리 85% 5분 (A14 기준) | Slack 운영 채널 알림 + 스레드에 상위 작업 | 확인 |
| 경고 | 온도 92°C 3분, 또는 메모리 93% | **신규 실행 중단**(`admission = paused`, 예약 파일에도), **새 예약 확정·예약 시작 보류**, 진행 중 예약자에게 "저장해 주세요" DM | 관리자가 판단 |
| 위험 | 하드웨어 스로틀링 지속, 또는 온도가 제조사 Tjmax 근처 | 위 + 관리자 멘션 | 관리자가 **해당 사용자와 연락 후** 일시 정지(`systemctl freeze` 또는 SIGSTOP) 또는 종료 결정 |
| 상태 불명 | 측정 5분 이상 없음, AX 중단 | 웹 "Unknown", 예약 파일 오래됨 → 실행기가 큰 작업 보수적으로 거부 | 운영진 확인 |
| 해소 | 기준 아래 10분 | `admission = open`, 보류된 예약 시작 | — |

- **예약 자원과 실제 사용 자원은 다르다.** "예약량은 여유인데 실제 사용량은 높다"(예약 없는 사용)와 "예약량은 꽉 찼는데 실제는 한가하다"(노쇼)는 둘 다 정상적으로 일어난다. 안전 판단(온도·실제 메모리)은 **실제 사용량**으로, 예약 승인은 **예약량**으로 한다.
- `admission = paused` 동안의 새 예약: 사용자 브리프대로 **확정을 거부**한다. 다만 과열은 보통 몇 분짜리라 며칠 뒤 예약까지 막는 것은 과할 수 있다 → "paused 동안 시작하는 예약만 거부"로 좁힐지는 운영진 결정(§13).
- 온도 기준은 CPU 모델의 Tjmax를 Phase 0에서 확인한 뒤 정한다. 위 숫자는 노트북 CPU 일반값에서 잡은 출발점일 뿐이다.
- **자동 종료(kill)는 하지 않는다.** 커널 OOM과 계정·예약 `MemoryMax`가 마지막 방어선이다.
- 일시 정지도 COMSOL 라이선스·네트워크 시간 초과로 계산을 잃을 수 있어서 **사람 결정**으로 둔다.
- 예약 시간이 끝난 작업: 자동 종료하지 않는다. 종료 15분 전·종료 시 DM. 다음 예약이 있고 실제 남은 자원이 다음 예약보다 적으면 다음 예약자와 운영진에게 **충돌 경고**를 보내고, 실행기는 다음 예약의 시작을 실제 자원이 생길 때까지 보류(대기 안내)한다.

## 8. 예약 화면 (`/[locale]/server`, 로그인 필요, `noindex`)

### 8.1 Server Status (서버마다 카드)

| 항목 | 출처 | 표시 |
| --- | --- | --- |
| 상태 Online / Offline / Maintenance | `server_status.online`, `servers.maintenance`, 점검 구간 | 배지 |
| Admission | `servers.admission` | "신규 실행 중단 중(과열)" 등 |
| 실제 CPU 사용률 · RAM 사용률 | `server_status` (AX 측정) | **실제 사용** 막대 (회색 계열) |
| 예약된 CPU / 예약 가능 CPU, 예약된 RAM / 예약 가능 RAM | `reservations` 합계(지금 시각), `servers` | **예약** 막대 (브랜드 색) — 실제 사용과 다른 막대, 같은 축에 섞지 않음 |
| CPU 온도, 스로틀링 | `server_status` | 수치 + 주의/경고 색 |
| GPU 정보 | `server_status.gpu` | 있을 때만 |
| 다음 예약 일정 | `reservations` | 시각과 CPU/RAM만 (이름 없음) |
| 마지막 측정 시각 | `server_status.measured_at` | 5분 넘으면 **Stale**, 30분 넘거나 없으면 **Unknown**(수치 숨김) |
| 안내 | 고정 | Phase 2: "예약은 자원을 강제하지 않습니다" |

계정명·다른 사람 이름은 이 화면에 나오지 않는다(A14 콕핏은 운영진용으로 따로 있음).

### 8.2 Reservation (신청)

서버 → 날짜 → 시작·종료(30분 칸) → CPU(정수, `min_cpu`–`max_cpu`) → RAM(GiB, `min_ram_gib`–`max_ram_gib`) → 작업 유형(COMSOL GUI · COMSOL 배치 · 기타) → 신청.

- 입력하는 동안 그 날의 **예약량 타임라인**(30분 칸별 남은 CPU·RAM)을 보여 준다. 이 미리보기는 화면용이고, 확정은 늘 DB 함수 `reserve`가 다시 검사한다.
- 범위 검증은 화면(즉시 안내)과 DB 함수(최종) 두 곳. 범위 밖은 "Server A는 예약 1건에 CPU 1–8, RAM 1–20 GiB까지입니다".
- 실패하면 이유(어느 시각에 어떤 자원이 얼마 부족한지) + 가능한 시간 3개 + "대기 등록".
- 본인 계정이 없는 서버는 선택지에서 "계정 연결 필요"로 비활성.

### 8.3 My Reservations

목록(서버, 시간, CPU/RAM, 상태, 본인 계정), 취소, 연장(가능할 때만 버튼), 상태 변경 이력.

### 8.4 Waitlist

대기 순번(그 서버 안에서), 요청 자원, **예상 가능 시간(추정, 보장 아님)**, 제안이 오면 [수락]/[거절]과 남은 시간, 대기 취소.

### 8.5 운영진 화면

전체 예약 상세(이름 포함), 점검 구간 등록, 강제 취소(사유 필수), 용량·요청 범위·최대 동시 수 변경(넘치는 예약 미리보기), `admission` 수동 전환, 부원 `blocked`, 매핑 읽기 전용, 감사 기록.

## 9. 백엔드·데이터베이스 (PostgreSQL 확정, 공급자는 승인 대기)

### 9.1 제약

- 홈페이지는 Vercel(서버리스 함수), 지금은 DB·환경변수·인증이 없다.
- AX 서버는 **들어오는 포트가 없다.** GitHub 웹훅만 Tailscale Funnel로 받고, 그 수신기는 POST 전용·HMAC 검증·상태 코드만 돌려준다(AX `sngd_ax/runtime/server.py` PushServer). 홈페이지가 AX에 직접 요청하지 않는다.
- AX는 학내 서버라 정전·점검·eduroam 장애가 있다.

### 9.2 구조

웹 → Vercel Route Handler → Postgres 함수. AX는 **밖으로 나가는 연결**로 1분마다 Postgres를 읽고(알림·예약 파일), 정해진 함수만 부른다(상태 변경·현황 기록·동기화). v1의 선택지 ②(AX SQLite + Funnel 예약 API)는 학내 서버 노출과 가용성 문제로 **채택하지 않았다**. 선택지 ③(Notion DB)은 트랜잭션이 없어 탈락 그대로.

| 장점 | |
| --- | --- |
| 가용성 | AX가 꺼져도 예약·취소는 됨(알림·노쇼 판정만 늦음, 화면에 "알림 지연" 배지) |
| 정합성 | 모든 쓰기가 DB 함수 + 서버 행 잠금 (§5.4) |
| 보안 | DB 접속 문자열은 Vercel·AX 비밀에만. 웹·AX 역할은 각자 필요한 함수만 실행 |

무료 등급 (2026-11 확인, **가입 전 다시 확인**):

| 서비스 | 무료 한도 | 주의 |
| --- | --- | --- |
| Neon | 프로젝트당 저장 약 0.5–1 GB, 월 컴퓨트 시간 한도, 5분 유휴 시 0으로 축소 ([Neon 문서](https://neon.com/docs/introduction/plans)). 문서마다 수치가 달라 가입 시 확인 | 첫 요청이 수백 ms 느릴 수 있음. AX가 1분마다 읽으면 거의 늘 깨어 있어 컴퓨트 시간을 더 씀 → 한도 확인 필요 |
| Supabase | DB 500 MB, 활성 프로젝트 2개, **1주 활동 없으면 일시 정지** ([Supabase 문서](https://supabase.com/docs/guides/platform/free-project-pausing)) | AX가 1분마다 읽으면 정지되지 않음 |
| Vercel Marketplace Postgres | Neon 기반, Vercel 프로젝트에 바로 연결 | 같은 Neon 한도 |

예약 데이터는 1년에 수천 행, `server_status`는 서버당 1행(덮어쓰기)이라 어느 쪽이든 저장 한도의 1%도 쓰지 않는다. **새 서비스 가입은 비용 비교 후 사용자 승인**(규칙)이 필요하다.

## 10. 감시 확장 (Layer 4)

| 지표 | Server A | Server B | 방법 |
| --- | --- | --- | --- |
| CPU 사용률·부하 | A14가 이미 부하(load) 읽음. 사용률 추가 | 수집 에이전트 | `/proc/stat` |
| RAM | A14 | 에이전트 | `/proc/meminfo`, cgroup |
| 예약 slice별 사용량 (Phase 3) | 추가 | 추가 | `/sys/fs/cgroup/ssc-reserved.slice/*/memory.current`, `cpu.stat` |
| GPU 사용률·VRAM·온도 | 없음 | 있으면 | `nvidia-smi --query-gpu=… --format=csv` |
| CPU 온도 | **추가** | 추가 | `/sys/class/hwmon/*/temp*_input` 또는 `/sys/class/thermal` (root 불필요한 경우가 많음, Phase 0 확인) |
| 스로틀링 | 추가 | 추가 | `/sys/devices/system/cpu/cpu*/thermal_throttle/*` |
| 디스크 | A14 | 에이전트 | |
| 작업 실행 시간 | A14 (프로세스 경과 시간) | 에이전트 | |
| 배터리·전원 (노트북) | 추가 | — | `/sys/class/power_supply` (AC 분리 시 알림) |

**예약과 실제의 대조 (AX가 매 회차, DB가 진실의 원천)**

| 불일치 | 감지 | 처리 |
| --- | --- | --- |
| 예약 없는 큰 작업 | A14 샘플(계정) + 매핑 + 예약 | 운영진 알림(계정명). Phase 2·3 모두 알림만 |
| 예약보다 많이 씀 (Phase 2) | 계정 사용량 > 예약 RAM | 본인 DM(안내), 반복 시 운영진 |
| 예약했는데 실행 없음 | 시작 후 20분 | 본인 DM → 30분에 `mark_no_show` |
| 예약 끝났는데 계속 실행 | 종료 시각 | DM, 다음 예약자·운영진 알림. **종료하지 않음** |
| 서버 꺼짐·수집 중단 | 샘플 5분 이상 없음 | 화면 Stale → Unknown, 새 예약 시작 알림 보류, 운영진 알림 |
| AX 중단 | `server_status.measured_at`, 예약 파일 시각 | 웹에 "알림 지연" 배지. 실행기는 §7.2 규칙 |
| DB 연결 실패 (AX에서) | 함수 호출 실패 | AX는 마지막 예약 파일을 그대로 두고(만료 시각 지나면 실행기가 보수 모드) 운영진 알림. 웹은 오류 화면 "잠시 후 다시" |

### 10.1 원격 장비(데스크톱) 수집

AX의 `host` 공급자는 **자기 기계만** 읽는다(`sngd_ax/provider/host.py`). 데스크톱은:

- (추천) 데스크톱에 **읽기 전용 수집 스크립트**(systemd 타이머 1분)가 JSON을 만들고, AX가 Tailscale 안에서 SSH(전용 계정, 강제 명령 `command="cat /run/ssc-metrics.json"`)로 가져온다. 데스크톱에 새 포트를 열지 않는다.
- 데스크톱이 AX로 푸시: AX에 새 수신 엔드포인트가 필요해서 비추천.

## 11. Claude API

필요 없다. 예약 검증·대기열·알림·자원 판정은 모두 규칙 기반이고, 자원 제한은 OS가 한다. 선택 기능 "주간 서버 사용 요약"도 A12 주간 보고처럼 숫자 집계로 충분하다 → **넣지 않는다.**

## 12. 테스트 (구현 단계, 로드맵 Phase 2·3에 배치)

| 묶음 | 테스트 |
| --- | --- |
| 인증 | 다른 Slack 워크스페이스 로그인 거부 · `team_id` 없음 거부 · 비활성(`inactive`)·`blocked` 부원 로그인 거부 · 로그인 중 비활성화되면 다음 요청 401 · 서버 계정 매핑 누락 시 예약 거부(`ACCOUNT_NOT_MAPPED`) · 세션 만료(절대·유휴) · 로그아웃 후 쿠키 재사용 거부 · CSRF(Origin 다름·토큰 없음·`state` 불일치·`nonce` 불일치) · 다른 사용자 예약·매핑 조회 차단(403/404) · 열린 리디렉션(`next=https://…`) 거부 · 로그에 토큰 없음 |
| 예약 | CPU 초과 거부 · RAM 초과 거부 · 최대 동시 작업 수 초과 거부 · 시간 구간 일부만 겹치는 예약(중간 시점 초과 감지) · 시작·종료 경계(10:00 종료 / 10:00 시작은 허용) · 서로 다른 서버의 독립 예약 · **동시 요청 20건**(병렬 연결, 합계 초과 0건, 성공 수 = 용량이 허용하는 최대) · 예약 연장 경쟁(두 사람이 같은 뒤 칸을 연장/예약) · 취소 후 자원 반환 · 조기 종료 시 남은 구간만 반환 · 노쇼 해제 · 서버 점검 중·점검 구간 예약 거부 · `admission paused` 거부 · 용량 감소 시 넘치는 예약 보고(자동 취소 없음) · 1인 한도 · 같은 `Idempotency-Key` 재전송 1건 · 함수 밖 직접 `insert`가 권한 오류 · 지연 트리거가 초과 상태 커밋 거부 · `fits` vs 1분 단위 기준 구현 속성 테스트 |
| 대기열 | 일부 자원만 반환되는 경우(부족하면 제안 없음) · FIFO 순서 · 뒤 순번 우선 제안 정책(`backfill`)과 `max_skips` 후 FIFO 전환 · 중복 수락(웹+Slack 동시, 같은 버튼 두 번 → 예약 1건) · 만료된 제안 수락 거부 · 취소와 수락 동시 발생 · 밤 시간 제안 보류 · 제안 중 자원이 `held`로 잡혀 직접 예약이 가져가지 못함 · 예상 가능 시간 계산 |
| 실행 제한 (Phase 3) | 예약과 실제 실행 상한 일치(`systemctl show … MemoryMax CPUQuota`) · 계정별 기존 상한과 충돌(24 GiB 예약 → 예약 slice로만 실행, 계정 slice는 20 GiB 그대로) · `ssc-reserved.slice` 합계 상한 · AX 중단(예약 파일 오래됨 → 보수 모드) · DB 연결 실패 · 온도 경고(기준 임시 하향 모의) → 신규 실행 중단·해소 후 재개 · **실행 중 작업 보호**(어떤 경로도 kill하지 않음을 코드·시험으로 확인) · 예약 종료 후 실행 중 + 다음 예약 → 경고·시작 보류 |

## 13. 결정이 필요한 것

1. "노트북 = 동아리 서버(100.108.250.99)" 해석이 맞는지, 데스크톱 설정 일정과 GPU 유무
2. Postgres 공급자(Neon / Supabase / Vercel Marketplace)와 가입 승인
3. 서버별 **예약 가능 CPU·RAM, 최대 동시 작업 수**(Phase 0 후). 특히 최대 동시 수를 지금 수동 규칙(2)으로 시작할지
4. 예약 1건 범위와 공정 사용 정책 §5.6의 시작값, 20 GiB 초과 예약의 승인 흐름
5. 대기열 정책: 엄격한 FIFO / 백필(추천) + `max_skips`
6. 매핑 복사본에 계정명을 둘지, "연결됨" 여부만 둘지(§6.3)
7. 허용 목록의 원천: 계정 매핑 + 운영진만으로 충분한지, 계정 없는 부원(`[server.members]`)도 로그인시킬지
8. `admission paused` 동안 모든 새 예약을 막을지, paused 중 시작하는 예약만 막을지
9. 한 사람이 "예약 RAM + 계정 상한"까지 쓸 수 있는 문제(§7.2)를 감시 알림으로 둘지
10. Phase 3을 언제 할지, 서버 관리자가 실행기·slice·sudoers·온도 센서 작업을 맡을 수 있는지
11. 온도 경고 기준 (Phase 0 실측 후)
