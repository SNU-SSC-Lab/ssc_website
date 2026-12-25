import "server-only";
import { MIN_SECRET_LENGTH, parseMember } from "@/lib/auth/members.mjs";

// The member list is the Notion database "Members" (운영실, organizers only). The website only reads it;
// organizers edit it in Notion.

const NOTION_VERSION = "2025-09-03";
const MAX_AGE_MS = 60_000;   // how long a change in Notion may take to reach signed-in members
const TIMEOUT_MS = 8_000;
const MAX_PAGES = 20;

export type Role = "member" | "operator";

export type Member = {
  id: string;
  url: string | null;
  display_name: string;
  email: string;
  role: Role;
  linux_account: string | null;
  active: boolean;
};

/** Whether every setting sign-in needs is present. Without them the portal says that sign-in is not ready. */
export function signInReady(): boolean {
  const env = process.env;
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.NOTION_MEMBERS_TOKEN
    && env.NOTION_MEMBERS_DATA_SOURCE_ID && (env.SSC_SESSION_SECRET ?? "").length >= MIN_SECRET_LENGTH);
}

type NotionPage = { in_trash?: boolean };
type NotionList = { results: NotionPage[]; has_more: boolean; next_cursor: string | null };

async function readMembers(): Promise<Member[]> {
  const source = encodeURIComponent(process.env.NOTION_MEMBERS_DATA_SOURCE_ID ?? "");
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const members: Member[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response: Response = await fetch(`https://api.notion.com/v1/data_sources/${source}/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.NOTION_MEMBERS_TOKEN}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
      cache: "no-store",
      signal,
    });
    if (!response.ok) throw new Error(`Notion answered ${response.status} for the Members database`);
    const list = (await response.json()) as NotionList;
    members.push(...list.results.filter((row) => !row.in_trash).map((row) => parseMember(row) as Member));
    if (!list.has_more) return members;
    cursor = list.next_cursor;
  }
  throw new Error("The Members database has more rows than expected");
}

let cached: { at: number; members: Member[] } | null = null;
let reading: { at: number; members: Promise<Member[]> } | null = null;

/**
 * The member list, at most a minute old and read no earlier than `since` (ms; Infinity always asks Notion). It lives only in this process's
 * memory, so emails are not written to a shared cache. When Notion cannot be read this throws: an old list is
 * never used, so someone who was deactivated does not stay in.
 */
export async function listMembers({ since = 0 } = {}): Promise<Member[]> {
  const usable = (at: number) => at >= since && Date.now() - at < MAX_AGE_MS;
  if (cached && usable(cached.at)) return cached.members;
  if (reading && usable(reading.at)) return reading.members;
  const at = Date.now();
  const mine = { at, members: readMembers() };
  reading = mine;
  try {
    const members = await mine.members;
    if (!cached || cached.at <= at) cached = { at, members };
    return members;
  } finally {
    if (reading === mine) reading = null;
  }
}
