# 전체 아키텍처 (갤러리 자동화 + 서버 예약)

- 상태: 설계안 · 2026-11-22 · 구현 전
- 이 폴더의 문서: [홈페이지 조사](WEBSITE_ARCHITECTURE_AUDIT.md) · [갤러리 자동화](GALLERY_AUTOMATION_DESIGN.md) · [서버 예약](SERVER_RESERVATION_DESIGN.md) · [AX 연동](SSC_AX_INTEGRATION_PLAN.md) · [로드맵](IMPLEMENTATION_ROADMAP.md)

## 한 장 그림

실선은 지금 있는 흐름, 굵은 선(`==>`)은 이번에 새로 생기는 흐름, 점선은 사람의 행동이다.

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
    A17["A17 갤러리 공개 (30분)<br/>EXIF 제거 · WebP · 해시"]
    A18["A18 예약 진행 (1분)<br/>알림 · 대기열 · 노쇼"]
    A14["A14 서버 감시 (1분)<br/>+ 온도 · 예약 대조"]
    SQL[("SQLite<br/>once · 지표 · 캐시")]
  end

  subgraph GH["GitHub snu-ssc/ssc_website"]
    J1["data/schedule.json"]
    J2["data/gallery.json<br/>public/gallery/**"]
  end

  subgraph Vercel["Vercel (Hobby)"]
    WEB["홈페이지 정적 페이지<br/>/schedule · /gallery · /gallery/[slug]"]
    API["/server · 예약 API<br/>(Route Handler, 로그인 필요)"]
  end

  DB[("예약 DB<br/>관리형 Postgres (추천)<br/>EXCLUDE 제약")]
  SLACK["Slack<br/>로그인(OIDC) · DM · 운영 채널"]
  HOSTA["Server A 자원<br/>cgroup · 실행기 · 센서"]
  HOSTB["Server B 데스크톱<br/>(설정 전)"]

  ORG -.->|"행사·사진 등록, Public 승인"| NG
  ORG -.->|"일정 입력"| NS
  NS --> A13 --> J1
  NG ==> A17 ==>|"한 커밋 (이미지 + JSON)"| J2
  J1 & J2 -->|"main push → 빌드"| WEB
  VIS -->|"보기"| WEB

  MEM ==>|"Slack으로 로그인"| SLACK
  SLACK ==>|"team_id 확인"| API
  MEM ==>|"예약·취소·대기"| API
  API ==>|"트랜잭션"| DB
  A18 ==>|"밖으로 나가는 연결: 읽기·상태 변경"| DB
  A18 ==>|"DM · [수락] 버튼"| SLACK
  A18 ==>|"예약 파일 (Phase 3)"| HOSTA
  A14 -->|"읽기"| HOSTA
  A14 ==>|"Tailscale SSH 읽기 (설정 후)"| HOSTB
  A14 -->|"알림"| SLACK
  A13 & A17 & A18 & A14 --- SQL
  MEM -.->|"SSH · RDP (지금 방식)"| HOSTA
```

## 경계와 원칙

| 경계 | 원칙 |
| --- | --- |
| Notion ↔ 홈페이지 | 직접 연결 없음. Notion 토큰은 AX에만. 공개 여부는 AX 승인 규칙 + Notion `Public` |
| AX ↔ 인터넷 | 들어오는 포트를 새로 만들지 않는다. AX는 GitHub·DB·Slack으로 **나가는** 연결만 |
| 홈페이지 ↔ 예약 데이터 | 예약 API만 DB에 접근. 로그인한 SSC 워크스페이스 부원만. 상세는 본인·운영진만 |
| 예약 ↔ 서버 접속 | 별개. 예약은 SSH·RDP 권한을 만들지 않는다 |
| 예약 ↔ 자원 제한 | MVP는 제한 없음(약속만). Phase 3에서 실행기 + cgroup으로 연결 |
| 자동화 ↔ 실행 중 작업 | 자동 종료 없음. 신규 실행 중단까지만 자동, 그 이상은 사람 |
| Claude API | 두 기능 모두 사용하지 않음 (규칙 기반) |

## 데이터가 어디에 있나

| 데이터 | 위치 | 공개 |
| --- | --- | --- |
| 공개 일정 | `data/schedule.json` (Git) | 공개 |
| 공개 갤러리 | `data/gallery.json` + `public/gallery/**` (Git) | 공개 |
| 원본 사진 | Notion (+ SSC 서버 고화질, 경로 미정) | 운영진 |
| 예약·대기열 | 예약 DB | 본인·운영진 (남에게는 "예약됨"만) |
| Slack ID ↔ 서버 계정 | AX `config.local` (Git 밖) | 운영진 |
| 서버 지표 | AX SQLite (8일) + Notion 콕핏 | 운영진 (부원은 `/server`로 본인 것만) |
| 비밀 | AX `secrets.sops.env`, Vercel 환경변수 | 없음 |
