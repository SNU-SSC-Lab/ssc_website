import "server-only";
import postgres from "postgres";

// The website connects as a login role in group `ssc_web`: it can only execute ssc.web_* and ssc.op_*
// functions (db/migrations/0001_members.sql). `prepare: false` keeps it working through a connection pooler.

let client: postgres.Sql | null = null;

export function db(): postgres.Sql {
  const url = process.env.SSC_WEB_DATABASE_URL;
  if (!url) throw new Error("SSC_WEB_DATABASE_URL is not set");
  client ??= postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 });
  return client;
}

export type Role = "member" | "operator";

export type SessionMember = {
  member_id: string;
  display_name: string;
  email: string;
  role: Role;
  linux_account: string | null;
};

export type MemberRow = SessionMember & {
  slack_user_id: string;
  active: boolean;
  google_linked: boolean;
  updated_at: Date;
  updated_by: string;
};

export async function login(email: string, sub: string, hash: Buffer, ttlSeconds: number): Promise<string> {
  const [row] = await db()`select ssc.web_login(${email}, ${sub}, ${hash}, ${`${ttlSeconds} seconds`}::interval) as result`;
  return row.result as string;
}

export async function sessionMember(hash: Buffer): Promise<SessionMember | null> {
  const [row] = await db()<SessionMember[]>`select * from ssc.web_session(${hash})`;
  return row ?? null;
}

export async function logout(hash: Buffer): Promise<void> {
  await db()`select ssc.web_logout(${hash})`;
}

export async function listMembers(hash: Buffer): Promise<MemberRow[]> {
  return db()<MemberRow[]>`select * from ssc.op_members(${hash})`;
}

export async function updateMember(hash: Buffer, memberId: string, role: Role, linuxAccount: string,
                                   active: boolean): Promise<string> {
  const [row] = await db()`select ssc.op_update_member(${hash}, ${memberId}::bigint, ${role}::ssc.member_role,
                                                         ${linuxAccount}, ${active}) as result`;
  return row.result as string;
}
