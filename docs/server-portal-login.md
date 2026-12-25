# 서버 포털 로그인

흐름: **Slack 부원 → SSCAgent의 [등록] 버튼 → Notion `Members` → 웹사이트 로그인**

| 단계 | 하는 일 | 상태 |
| --- | --- | --- |
| Slack → Notion | 새 부원 알림에서 운영진이 [등록]을 누르면 SSCAgent가 한 행을 추가 | `ssc-ax` 저장소에서 작업 예정. 그 전에는 운영진이 Notion에 직접 추가 |
| Notion → 로그인 | Google로 확인된 이메일이 명단에 하나만 있고 `Active`가 켜져 있으면 로그인 | 이 저장소 |

## Notion `Members` (운영실 아래, 운영진 전용)

| 열 | 형식 | 뜻 |
| --- | --- | --- |
| `Name` | 제목 | 화면에 나오는 이름 |
| `Email` | 이메일 | Slack 프로필 이메일. 같은 Google 계정으로 로그인 |
| `Slack ID` | 텍스트 | SSCAgent가 같은 사람을 찾는 값 |
| `Role` | 선택 | `Member` / `Organizer`. 비어 있으면 `Member` |
| `Server Account` | 텍스트 | `ssc01` 형식. 다른 값은 없는 것으로 봄 |
| `Active` | 체크 | 꺼져 있으면 로그인할 수 없음 |

- 열 이름이나 형식을 바꾸면 로그인이 모두 멈춘다. 바꾸려면 `lib/auth/members.mjs`와 같이 바꾼다.
- 이 페이지를 고칠 수 있는 사람은 누구든 로그인 권한을 줄 수 있다. 운영진에게만 공유한다.

## 동작

- 역할과 활성 여부는 쿠키가 아니라 명단에서 매번 읽는다. 명단은 서버 메모리에 최대 1분 보관하므로, `Active`를 끄면 약 1분 안에 막힌다.
- 로그인하는 순간에는 Notion을 바로 읽는다.
- Notion을 읽지 못하면 아무도 들어오지 못한다. 옛 명단으로 통과시키지 않는다.
- 세션은 서명된 쿠키이고 7일 뒤 끝난다. 모두 로그아웃시키려면 `SSC_SESSION_SECRET`을 바꾼다.

## 설정 (Vercel 환경 변수, 로컬은 `.env.local`)

| 이름 | 값 |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | 기존 Google 로그인 값 |
| `NOTION_MEMBERS_TOKEN` | **읽기 전용** Notion 연결의 토큰. `Members`에만 공유한다 |
| `NOTION_MEMBERS_DATA_SOURCE_ID` | `Members`의 데이터 소스 ID (Notion 데이터베이스 설정에서 복사) |
| `SSC_SESSION_SECRET` | 32자 이상의 임의 값: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |

하나라도 없으면 포털은 "로그인은 준비 중"을 보여 준다.
