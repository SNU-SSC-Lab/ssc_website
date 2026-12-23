import type { ProgramSlug } from "./program-data";
import type { Locale } from "./site-data";

export type { Locale } from "./site-data";

type Gallery = { label: string; title: string; image?: string; alt: string; detail: string; visual?: "circuit" };
type NoticeBase = { date: string; month: string; type: "Event" | "Notice"; title: string; actionLabel?: string };
type Notice = NoticeBase & (
  | { summary: string; href?: string; external?: boolean; programSlug?: never }
  | { programSlug: ProgramSlug; summary?: never; href?: never; external?: never }
);

type LandingCopy = {
  nav: Record<"about" | "programs" | "projects" | "schedule" | "gallery" | "news" | "contact" | "server", string>;
  navGroups: Record<"ssc" | "activity" | "infra", string>;
  hero: { title: string; lede: string; primary: string; secondary: string };
  metrics: [string, string][];
  about: { title: string; description: string; values: { icon: string; title: string; description: string }[] };
  programSection: { title: string; description: string }; categories: string[];
  gallerySection: { title: string; description: string }; gallery: Gallery[];
  newsSection: { title: string; description: string }; searchPlaceholder: string; noticeTypes: string[]; notices: Notice[];
  faqSection: { title: string; description: string }; faq: { question: string; answer: string }[];
  contact: { title: string; description: string; button: string };
};

const workshop = "/images/activities/jeju-technical-workshop.jpg";

export const landing: Record<Locale, LandingCopy> = {
  ko: {
    nav: { about: "소개", programs: "프로그램", projects: "프로젝트", schedule: "일정", gallery: "갤러리", news: "소식", contact: "연락처", server: "서버 포털" },
    navGroups: { ssc: "SSC", activity: "활동", infra: "인프라" },
    hero: { title: "반도체의 내일을\n함께 설계합니다.", lede: "SNU SemiCon은 배우고, 만들고, 연결하며\n차세대 반도체 리더로 성장하는 서울대학교 학생 커뮤니티입니다.", primary: "프로그램 살펴보기", secondary: "SSC 소개" },
    metrics: [["06", "CORE AREAS"], ["20+", "MEMBERS"], ["∞", "POSSIBILITIES"]],
    about: { title: "호기심을 회로로,\n아이디어를 현실로.", description: "SSC는 전공과 경험의 경계를 넘어 반도체를 깊이 있게 탐구하는 커뮤니티입니다. 함께 질문하고, 직접 구현하며, 산업의 미래와 연결됩니다.", values: [{ icon: "◌", title: "Learn", description: "기초 이론부터 최신 기술까지. 서로의 관점으로 더 깊게 이해합니다." }, { icon: "⌁", title: "Build", description: "아이디어를 설계와 검증으로 이어 실제 결과물로 완성합니다." }, { icon: "↗", title: "Connect", description: "연구실과 산업 현장을 만나 더 넓은 가능성을 발견합니다." }] },
    programSection: { title: "관심이 기술이 되는\n모든 과정", description: "스터디부터 프로젝트, 현장 경험까지. 원하는 만큼 깊이 들어갈 수 있습니다." }, categories: ["All", "Study", "Project", "Industry"],
    gallerySection: { title: "배움의 순간이\n우리의 다음 장면이 됩니다.", description: "작은 질문에서 시작해 서로의 성장을 기록하는 SSC의 현장입니다." },
    gallery: [{ label: "WORKSHOP", title: "Jeju Technical Workshop", image: workshop, alt: "노트북으로 기술 워크숍을 진행하는 SSC 구성원", detail: "기술에 몰입하고 서로의 아이디어를 나눈 SSC의 제주 테크니컬 워크숍입니다." }, { label: "FIELD NOTE", title: "2026 Technical Workshop", image: "/images/activities/jeju-technical-workshop-2026.jpg", alt: "기술 워크숍 현장에서 단체 사진을 촬영한 SSC 구성원", detail: "2026 기술 기반 창업동아리 기술 워크숍에서 함께한 SSC 구성원들의 기록입니다." }, { label: "PROJECT", title: "From Idea to Silicon", alt: "회로 패턴으로 표현한 SSC 프로젝트", detail: "구현과 검증을 반복하며 아이디어를 실제 설계로 이어갑니다.", visual: "circuit" }],
    newsSection: { title: "지금 SSC에서\n일어나고 있는 일", description: "SSC의 새로운 소식을 빠르게 확인하세요. 전체 일정은 일정 메뉴에 있습니다." }, searchPlaceholder: "소식 검색", noticeTypes: ["All", "Event", "Notice"],
    notices: [{ date: "18", month: "SEP", type: "Event", title: "2026 하반기 신입 부원 모집 마감", summary: "2기 부원 모집을 마감했습니다. 다음 모집은 소식과 인스타그램에서 알려 드립니다." }, { date: "26", month: "SEP", type: "Event", title: "Semiconductor Industry Talk", summary: "반도체 산업의 현재와 다음 변화를 함께 이야기합니다." }, { date: "03", month: "OCT", type: "Notice", title: "2학기 정규 스터디 안내", programSlug: "study", actionLabel: "스터디 안내 ↗" }, { date: "06", month: "NOV", type: "Event", title: "2기 킥오프", summary: "2기와 함께하는 첫 모임을 열었습니다. 현장 사진은 갤러리에 있습니다.", href: "/ko/gallery", actionLabel: "갤러리 보기 →" }, { date: "20", month: "NOV", type: "Notice", title: "1·2차 연구 세션", summary: "11월 13–14일 공정/소자 주제발표, 20–21일 격주 성과공유회를 진행했습니다.", href: "/ko/gallery", actionLabel: "갤러리 보기 →" }, { date: "27", month: "NOV", type: "Event", title: "MyChip 포스터 발표", summary: "대한전자공학회 추계학술대회(곤지암리조트)에서 MyChip 포스터를 발표했습니다." }, { date: "28", month: "NOV", type: "Notice", title: "기말 휴식기 · 12월 18일 활동 재개", summary: "12월 12일까지 쉬고, 12월 18일(금) 16:00 44-1동 신양학술관 206호에서 다시 모입니다.", href: "/ko/schedule", actionLabel: "일정 보기 →" }],
    faqSection: { title: "궁금한 점이\n있나요?", description: "더 알고 싶은 내용이 있다면 언제든 SSC에 연락해 주세요." }, faq: [{ question: "SSC에는 어떤 학생이 참여할 수 있나요?", answer: "반도체에 관심이 있는 서울대학교 학생이라면 전공과 무관하게 지원할 수 있습니다." }, { question: "반도체 경험이 없어도 지원할 수 있나요?", answer: "물론입니다. 기초부터 함께 배우는 스터디로 시작할 수 있습니다." }, { question: "프로젝트는 어떤 방식으로 진행되나요?", answer: "관심 분야를 바탕으로 팀 또는 개인 프로젝트를 정하고, 정기 피드백과 공유 세션을 통해 발전시킵니다." }],
    contact: { title: "다음 회로를\n함께 그려볼까요?", description: "새로운 질문, 협업 제안, SSC에 대한 모든 문의를 기다립니다.", button: "SSC에 연락하기" },
  },
  en: {
    nav: { about: "About", programs: "Programs", projects: "Projects", schedule: "Schedule", gallery: "Gallery", news: "News", contact: "Contact", server: "Server Portal" },
    navGroups: { ssc: "SSC", activity: "Activities", infra: "Infrastructure" },
    hero: { title: "Designing the future\nof semiconductors, together.", lede: "SNU SemiCon is a student community at Seoul National University\nwhere curiosity becomes capability and ideas become silicon.", primary: "Explore programs", secondary: "About SSC" },
    metrics: [["06", "CORE AREAS"], ["20+", "MEMBERS"], ["∞", "POSSIBILITIES"]],
    about: { title: "From curiosity to circuits,\nfrom ideas to impact.", description: "SSC is a community for students who want to explore semiconductors beyond boundaries. We question together, build with intention, and connect with the future of industry.", values: [{ icon: "◌", title: "Learn", description: "Build a stronger foundation by studying the fundamentals and emerging technology together." }, { icon: "⌁", title: "Build", description: "Carry ideas through design, validation, and iteration into something real." }, { icon: "↗", title: "Connect", description: "Meet the labs and industries shaping what comes next." }] },
    programSection: { title: "Every step where\ninterest becomes technology.", description: "From study groups to projects and field visits: go as deep as you want." }, categories: ["All", "Study", "Project", "Industry"],
    gallerySection: { title: "The moments we learn\nbecome our next move.", description: "A record of shared questions, focused work, and growth at SSC." },
    gallery: [{ label: "WORKSHOP", title: "Jeju Technical Workshop", image: workshop, alt: "SSC members working on laptops during a technical workshop", detail: "A focused SSC technical workshop in Jeju: bright ideas and conversations that continued beyond the room." }, { label: "FIELD NOTE", title: "2026 Technical Workshop", image: "/images/activities/jeju-technical-workshop-2026.jpg", alt: "SSC members at a technical workshop", detail: "A record of SSC members at the 2026 technology-based startup club workshop." }, { label: "PROJECT", title: "From Idea to Silicon", alt: "Circuit-inspired visual for an SSC project", detail: "Turning a question into a real design through repeated implementation and validation.", visual: "circuit" }],
    newsSection: { title: "What is happening\nat SSC now.", description: "Stay current with SSC news. The full schedule lives under Schedule." }, searchPlaceholder: "Search news", noticeTypes: ["All", "Event", "Notice"],
    notices: [{ date: "18", month: "SEP", type: "Event", title: "2026 Fall Recruitment closed", summary: "Recruitment for our second generation is closed. The next round will be announced here and on Instagram." }, { date: "26", month: "SEP", type: "Event", title: "Semiconductor Industry Talk", summary: "A conversation about the present and next chapter of the semiconductor industry." }, { date: "03", month: "OCT", type: "Notice", title: "Fall Study Program Guide", programSlug: "study", actionLabel: "View guide ↗" }, { date: "06", month: "NOV", type: "Event", title: "Second-generation kickoff", summary: "Our first meeting with the second generation. Photos are in the gallery.", href: "/en/gallery", actionLabel: "Gallery →" }, { date: "20", month: "NOV", type: "Notice", title: "Research sessions 1 and 2", summary: "Process & device talks on Nov 13–14 and the biweekly progress review on Nov 20–21.", href: "/en/gallery", actionLabel: "Gallery →" }, { date: "27", month: "NOV", type: "Event", title: "MyChip poster", summary: "We presented our MyChip poster at the IEIE Fall Conference (Konjiam Resort)." }, { date: "28", month: "NOV", type: "Notice", title: "Exam break · back on Dec 18", summary: "We break until Dec 12 and meet again on Friday, Dec 18, 16:00, in Room 206, Building 44-1.", href: "/en/schedule", actionLabel: "Schedule →" }],
    faqSection: { title: "Have a question?", description: "If there is anything else you would like to know, get in touch with SSC." }, faq: [{ question: "Who can join SSC?", answer: "Any Seoul National University student who is interested in semiconductors can apply, regardless of major." }, { question: "Can I apply without prior experience?", answer: "Absolutely. Our study groups start from the fundamentals." }, { question: "How do projects work?", answer: "Members form teams or pursue individual ideas, with regular feedback and sharing sessions throughout the process." }],
    contact: { title: "Shall we design\nthe next circuit?", description: "We welcome new questions, collaboration ideas, and every inquiry about SSC.", button: "Contact SSC" },
  },
};
