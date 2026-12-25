import type { Locale } from "@/lib/site-data";

export const portalCopy = {
  ko: {
    kicker: "SERVER PORTAL",
    title: "동아리 서버 포털",
    lead: "SSC 부원 전용 공간입니다. 내 서버 계정을 확인하고, 곧 CPU·RAM 단위로 동아리 서버를 예약할 수 있습니다.",
    signInTitle: "로그인",
    signInBody: "Slack 프로필에 등록된 이메일과 같은 Google 계정으로 로그인하세요.",
    signIn: "Google 계정으로 로그인",
    signInNote: "가입 화면은 없습니다. Slack에 들어오면 운영진이 등록해 드립니다.",
    signInSoon: "로그인은 준비 중입니다. 서버 계정은 Slack에서 운영진에게 문의해 주세요.",
    signOut: "로그아웃",
    hello: (name: string) => `${name || "부원"}님`,
    cards: {
      account: "내 계정",
      reserve: "서버 예약",
      admin: "운영진",
      help: "도움말",
    },
    account: "서버 계정",
    assigned: "배정됨",
    pending: "배정 대기",
    noAccount: "서버 계정이 배정되면 예약할 수 있습니다. 필요하면 운영진에게 Slack으로 알려 주세요.",
    role: { member: "부원", operator: "운영진" } as Record<string, string>,
    soon: "준비 중",
    reserveBody: "원하는 시간에 CPU·RAM을 나눠 예약하고, 자리가 없으면 대기열에 올라 Slack으로 알림을 받습니다.",
    reservePoints: ["CPU·RAM 단위 예약", "대기열과 Slack 알림", "시작·종료 알림"],
    adminBody: "회원의 역할·서버 계정·활성 여부를 봅니다. 수정은 Notion에서 합니다.",
    adminLink: "회원 목록 열기",
    stats: { total: "전체", active: "활성", pending: "계정 대기", operators: "운영진" },
    helpItems: [
      "서버 접속 방법은 Slack 공지와 동아리 안내 문서를 참고하세요.",
      "계정·로그인 문제는 운영진에게 Slack으로 문의하세요.",
    ],
    login: {
      not_registered: "등록된 부원이 아닙니다. Slack 프로필 이메일과 같은 Google 계정으로 로그인했는지 확인하고, 그래도 안 되면 운영진에게 문의하세요.",
      inactive: "비활성화된 계정입니다. 운영진에게 문의하세요.",
      duplicate: "회원 명단에 같은 이메일이 두 번 있어 로그인할 수 없습니다. 운영진에게 알려 주세요.",
      unavailable: "지금 회원 명단을 확인할 수 없습니다. 잠시 뒤 다시 시도하세요.",
      email_unverified: "Google에서 이메일 인증이 끝나지 않은 계정입니다.",
      no_email: "Google 계정에서 이메일을 받지 못했습니다.",
      expired: "로그인 시간이 지났습니다. 다시 시도하세요.",
      cancelled: "로그인을 취소했습니다.",
      failed: "로그인에 실패했습니다. 다시 시도하세요.",
    } as Record<string, string>,
    adminTitle: "회원 목록",
    adminLead: "명단의 원본은 Notion 운영실의 Members입니다. 역할·서버 계정·활성 여부는 Notion에서 고치고, 여기에는 1분 안에 반영됩니다.",
    back: "포털로 돌아가기",
    search: "이름·이메일·계정 검색",
    filters: { all: "전체", active: "활성", pending: "계정 대기", operators: "운영진", inactive: "비활성" },
    columns: { member: "회원", role: "역할", account: "서버 계정", active: "활성", edit: "수정" },
    roles: { member: "부원", operator: "운영진" },
    edit: "Notion에서 열기",
    activeBadge: "활성",
    inactiveBadge: "비활성",
    empty: "등록된 회원이 없습니다.",
    noMatch: "조건에 맞는 회원이 없습니다.",
  },
  en: {
    kicker: "SERVER PORTAL",
    title: "Club Server Portal",
    lead: "For SSC members. Check your server account; soon you will reserve the club servers by CPU and RAM.",
    signInTitle: "Sign in",
    signInBody: "Use the Google account of the email in your Slack profile.",
    signIn: "Sign in with Google",
    signInNote: "There is no sign-up. Organizers register you once you join Slack.",
    signInSoon: "Sign-in is coming soon. Ask the organizers on Slack about your server account.",
    signOut: "Sign out",
    hello: (name: string) => name || "Member",
    cards: {
      account: "My account",
      reserve: "Reservations",
      admin: "Organizers",
      help: "Help",
    },
    account: "Server account",
    assigned: "Assigned",
    pending: "Pending",
    noAccount: "You can reserve once a server account is assigned. Ask an organizer on Slack if you need one.",
    role: { member: "Member", operator: "Organizer" } as Record<string, string>,
    soon: "Coming soon",
    reserveBody: "Reserve CPU and RAM for the time you need; when the server is full, join the waitlist and get a Slack message.",
    reservePoints: ["Reserve by CPU and RAM", "Waitlist with Slack alerts", "Start and end reminders"],
    adminBody: "See members' roles, server accounts and access. Edit them in Notion.",
    adminLink: "Open members",
    stats: { total: "Total", active: "Active", pending: "No account", operators: "Organizers" },
    helpItems: [
      "See the Slack announcements and club guides for how to connect to the servers.",
      "For account or sign-in problems, message an organizer on Slack.",
    ],
    login: {
      not_registered: "This account is not a registered member. Use the Google account of your Slack profile email, or ask an organizer.",
      inactive: "This account is deactivated. Please ask an organizer.",
      duplicate: "This email is on the member list twice, so sign-in is blocked. Please tell an organizer.",
      unavailable: "The member list cannot be checked right now. Please try again shortly.",
      email_unverified: "Google has not verified this account's email.",
      no_email: "Google did not share an email address.",
      expired: "Sign-in timed out. Please try again.",
      cancelled: "Sign-in was cancelled.",
      failed: "Sign-in failed. Please try again.",
    } as Record<string, string>,
    adminTitle: "Members",
    adminLead: "The list lives in Notion (운영실 › Members). Edit role, server account and access there; changes appear here within a minute.",
    back: "Back to portal",
    search: "Search name, email or account",
    filters: { all: "All", active: "Active", pending: "No account", operators: "Organizers", inactive: "Inactive" },
    columns: { member: "Member", role: "Role", account: "Server account", active: "Active", edit: "Edit" },
    roles: { member: "Member", operator: "Organizer" },
    edit: "Open in Notion",
    activeBadge: "Active",
    inactiveBadge: "Inactive",
    empty: "No members yet.",
    noMatch: "No members match.",
  },
} satisfies Record<Locale, unknown>;

export type PortalCopy = (typeof portalCopy)[Locale];
export type AdminCopy = Omit<PortalCopy, "hello">;

/** The copy without functions, for client components (functions cannot cross the server/client boundary). */
export function plainCopy(copy: PortalCopy): AdminCopy {
  return Object.fromEntries(Object.entries(copy).filter(([, value]) => typeof value !== "function")) as AdminCopy;
}

/** Counts for the organizer card and the member screen. */
export function memberStats(members: { active: boolean; role: string; linux_account: string | null }[]) {
  return {
    total: members.length,
    active: members.filter((m) => m.active).length,
    pending: members.filter((m) => m.active && !m.linux_account).length,
    operators: members.filter((m) => m.active && m.role === "operator").length,
  };
}
