# 전체 아키텍처 (갤러리 자동화 + 서버 예약)

- 상태: **Architecture Revision v2** · 2026-11-24 · 설계안, 구현 승인 별도 (v1: 2026-11-22)
- 확정 (2026-11-24): 인증 = **Slack OIDC + 기존 Linux 계정(`sscNN`) 매핑** · 예약 = **CPU/RAM 자원 기반 동시 예약** · 예약 원본 = **PostgreSQL**
- 이 폴더의 문서: [홈페이지 조사](WEBSITE_ARCHITECTURE_AUDIT.md) · [갤러리 자동화](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약](SERVER_RESERVATION_DESIGN.md) · [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [로드맵](IMPLEMENTATION_ROADMAP.md)
- 구현 현황: 갤러리 홈페이지 쪽 `SNU-SSC-Lab/ssc_website#11`, AX A17 `SNU-SSC-Lab/ssc-ax#47`(꺼진 채) — 둘 다 리뷰 대기, 머지 전. 서버 예약은 구현 전

## 용어 (모든 문서 공통)

| 용어 | 뜻 |
| --- | --- |
| **CPU** | 논리 CPU(`nproc`이 세는 하드웨어 스레드). 물리 코어는 "물리 코어"라고 따로 쓴다 |
| **GiB** | RAM 단위 (2³⁰ 바이트) |
| **물리 자원** | 기계의 CPU·RAM |
| **예약 가능 용량** | 예약에 나눠 줄 몫 (물리 − 시스템 몫 − 예약 없는 작업 몫). Phase 0 후 운영진이 정함 |
| **예약량** | 겹치는 예약들의 CPU·RAM 합 — 예약 엔진이 "예약량 ≤ 예약 가능 용량"을 보장 |
| **실제 사용량** | 커널이 보는 사용량 — A14가 측정 |
| **계정별 상한** | 지금 서버에 적용된 계정 cgroup 상한 (16 GiB 억제 / 20 GiB 최대). 예약과 별개, 그대로 유지 |
| **활성 부원** | 예약 DB `members.status = active`(AX가 계정 매핑·운영진 목록에서 동기화). 워크스페이스 소속만으로는 아님 |
| **A17 / A18** | AX 기능 번호: 갤러리 공개 / 서버 예약 |

## 한 장 그림

실선은 지금 있는 흐름, 굵은 선(`==>`)은 새로 생기는 흐름, 점선은 사람의 행동이다.

```mermaid
flowchart LR
  subgraph People["사람"]
    ORG["운영진"]
    MEM["부원"]
    VIS["방문자"]
  end

  subgraph Notion["Notion"]
    NS["Sessions · Events"]
    NG["SSC Photo Gallery<br/>(Public 승인)"]
  end

  subgraph AX["SSC AX · 동아리 서버 (Server A, 노트북)"]
    A13["A13 일정 공개 (30분)"]
    A17["A17 갤러리 공개 (30분)<br/>EXIF 제거 · WebP · 한 커밋"]
    A18["A18 예약 진행 (1분)<br/>알림 · 대기 제안 · 노쇼 · 현황 기록"]
    SYNC["A18 동기화 (10분)<br/>계정 매핑 → 허용 목록"]
    A14["A14 서버 감시 (1분)<br/>+ 온도 · 예약량↔실제 대조"]
    CFG[("config.local<br/>[server.accounts] 원본")]
    SQL[("SQLite<br/>once · 지표 · 상태")]
  end

  subgraph GH["GitHub SNU-SSC-Lab/ssc_website"]
    J1["data/schedule.json"]
    J2["data/gallery.json<br/>public/gallery/**"]
  end

  subgraph Vercel["Vercel (Hobby)"]
    WEB["정적 페이지<br/>/schedule · /gallery · /gallery/[slug]"]
    API["/server · 인증 · 예약 API<br/>(Route Handler, 세션)"]
  end

  DB[("예약 DB · PostgreSQL<br/>servers(예약 가능 CPU·RAM)<br/>reservations · waitlist<br/>members · member_accounts<br/>sessions · server_status<br/>쓰기 = 함수 + 서버 행 잠금")]
  SLACK["Slack<br/>OIDC 로그인 · DM · 운영 채널"]
  HOSTA["Server A 자원<br/>계정 slice 16/20 GiB (유지)<br/>ssc-reserved.slice (Phase 3)"]
  HOSTB["Server B 데스크톱<br/>(설정 전)"]

  ORG -.->|"행사·사진 등록, Public 승인"| NG
  ORG -.->|"일정 입력"| NS
  ORG -.->|"계정 매핑 수정"| CFG
  NS --> A13 --> J1
  NG ==> A17 ==>|"한 커밋 (이미지 + JSON)"| J2
  J1 & J2 -->|"main push → 빌드"| WEB
  VIS -->|"보기"| WEB

  MEM ==>|"Slack으로 로그인"| SLACK
  SLACK ==>|"ID 토큰 (team_id 확인)"| API
  MEM ==>|"예약 (CPU·RAM·시간)·대기·수락"| API
  API ==>|"reserve() 등 함수 호출"| DB
  CFG ==> SYNC ==>|"sync_members()"| DB
  A18 ==>|"밖으로 나가는 연결: 읽기 · 상태 함수 · 현황 기록"| DB
  A18 ==>|"DM · [수락] 버튼"| SLACK
  SLACK ==>|"버튼 클릭 → accept_offer()"| A18
  A18 ==>|"예약 파일 (Phase 3)"| HOSTA
  A14 -->|"읽기"| HOSTA
  A14 ==>|"Tailscale SSH 읽기 (설정 후)"| HOSTB
  A14 -->|"알림"| SLACK
  A13 & A17 & A18 & A14 --- SQL
  MEM -.->|"SSH · RDP (지금 방식, 예약과 별개)"| HOSTA
```

## 책임 나누기

| | 홈페이지 (Vercel) | 예약 DB (PostgreSQL) | SSC AX (동아리 서버) | 실제 서버 (Server A/B) |
| --- | --- | --- | --- | --- |
| 인증 | Slack OIDC 검증, 세션 발급·폐기, CSRF | 허용 목록·세션 저장 | 허용 목록·매핑 동기화 (원본 `config.local`) | SSH·RDP 계정 (지금 그대로) |
| 예약 | 화면, 입력 검증(안내용), 함수 호출 | **예약 엔진**: 구간 자원 검증, 서버 행 잠금, 상태 전이, 대기열 평가 (§5 [서버 예약](SERVER_RESERVATION_DESIGN.md#5-예약-엔진-resource-aware-reservation-engine)) | 시작·종료·노쇼·만료 처리 함수 호출, Slack DM·버튼 | — |
| 용량 | 표시 | `servers`의 예약 가능 CPU·RAM·최대 동시 수 | — | 물리 값 (Phase 0 점검) |
| 감시 | 현황 표시 (Stale / Unknown) | `server_status` 저장 | 측정·대조·알림·`admission` 전환 | 측정 대상 |
| 실행 제한 | 안내 문구 | — | 예약 파일 쓰기 (Phase 3) | 계정 slice 유지, 예약 slice·실행기 (Phase 3, 관리자) |
| 갤러리 | 커밋된 JSON·이미지 표시 | — | Notion → 변환 → 커밋 | — |

## 서버별 용량 표시 (예시, Phase 0 후 확정)

| 서버 | 물리 | 예약 가능 | 최대 동시 | 상태 |
| --- | --- | --- | --- | --- |
| Server A (노트북 = 동아리 서버로 해석) | CPU 20 (논리), RAM 62 GiB, GPU 없음 | CPU 16, RAM 48 GiB (**예시**) | 2 (지금 수동 규칙) | 운영 중, 계정 상한 16/20 GiB |
| Server B (데스크톱) | 미정 | 미정 | 미정 | 설정 전 |

## 경계와 원칙

| 경계 | 원칙 |
| --- | --- |
| Notion ↔ 홈페이지 | 직접 연결 없음. Notion 토큰은 AX에만. 공개 여부는 AX 승인 규칙 + Notion `Public` |
| AX ↔ 인터넷 | 들어오는 포트를 새로 만들지 않는다. AX는 GitHub·DB·Slack으로 **나가는** 연결만 |
| 홈페이지 ↔ AX | **직접 요청 없음.** 둘은 예약 DB를 사이에 두고만 만난다. 웹은 AX 설정을 읽지 않는다 |
| 홈페이지 ↔ 예약 데이터 | 예약 API만 DB에 접근, 그것도 함수 `execute` 권한만. 로그인한 활성 부원만. 상세·계정은 본인·운영진만 |
| 예약 ↔ 서버 접속 | 별개. 예약은 SSH·RDP 권한을 만들지 않는다. 웹은 Linux 비밀번호를 받지 않는다 |
| 예약 ↔ 자원 제한 | Phase 2는 장부만(OS 상한 변경 없음, 화면에 명시). Phase 3에서 실행기 + 예약 slice로 연결. **계정별 상한은 어느 단계에서도 제거하지 않는다** |
| 예약량 ↔ 실제 사용량 | 다른 지표. 승인은 예약량으로, 안전 판단은 실제 사용량으로 |
| 자동화 ↔ 실행 중 작업 | 자동 종료 없음. 신규 실행·예약 시작 보류까지만 자동, 그 이상은 사람 |
| Claude API | 두 기능 모두 사용하지 않음 (규칙 기반) |

## 데이터가 어디에 있나

| 데이터 | 위치 | 공개 |
| --- | --- | --- |
| 공개 일정 | `data/schedule.json` (Git) | 공개 |
| 공개 갤러리 | `data/gallery.json` + `public/gallery/**` (Git) | 공개. 공개 취소해도 Git 이력·이전 Vercel 배포에는 남음 → [갤러리 §6.3](GALLERY_AUTOMATION_DESIGN.md#63-공개-취소와-완전-삭제) |
| 원본 사진 | Notion (+ SSC 서버 고화질, 경로 미정) | 운영진 |
| 예약·대기열 | 예약 DB | 본인·운영진 (남에게는 시간·CPU/RAM 합계만) |
| Slack ID ↔ 서버 계정 (원본) | AX `config.local` (Git 밖) | 운영진 |
| Slack ID ↔ 서버 계정 (복사본) | 예약 DB `member_accounts` (계정명 또는 "연결됨"만 — 결정 대기) | 본인 것만 / 운영진 |
| 서버 현황 (요약) | 예약 DB `server_status` (서버당 1행) | 로그인한 부원 (계정명 없음) |
| 서버 지표 (상세) | AX SQLite (8일) + Notion 콕핏 | 운영진 (부원은 `/server`로 본인 것만) |
| 비밀 | AX `secrets.sops.env`, Vercel 환경변수 | 없음 |

## v1 → v2에서 바뀐 것

| 항목 | v1 (2026-11-22) | v2 (2026-11-24) |
| --- | --- | --- |
| 예약 단위 | 서버 하나를 시간 칸으로 통째로 | **CPU·RAM 단위**, 합계가 용량 안이면 같은 서버 동시 예약 |
| 겹침 방지 | `EXCLUDE USING gist` 제약 | 서버 행 잠금 + 구간 경계 스윕 검증 + 함수로만 쓰기 |
| 예약 DB | 결정 대기 (① Postgres 추천) | PostgreSQL 확정 (공급자·가입은 승인 대기) |
| 계정 매핑 | AX `config.local`에만, 웹 DB에 넣지 않음 | 원본은 그대로, **DB에 복사본**(매핑 누락 거부·본인 조회용) |
| 로그인 허용 | 워크스페이스 소속 | 워크스페이스 + **활성 부원 허용 목록** |
| 세션 | 서명 쿠키 12시간 | DB 세션(즉시 폐기 가능) + CSRF 토큰 + Origin 검사 |
| 대기열 | 서버 칸이 비면 다음 사람 | 요청 CPU·RAM이 실제로 들어가는지 평가, FIFO / 백필 비교 |
| 갤러리 | — | 구현과 용어 맞춤, 완전 삭제·동의 기록 절차 보완 |
