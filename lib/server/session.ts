import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { memberOfSession, readSession } from "@/lib/auth/members.mjs";
import { SESSION_COOKIE } from "@/lib/auth/oidc.mjs";
import { listMembers, type Member } from "@/lib/server/members";

/**
 * The signed-in, active member, or null. The cookie only says who signed in; role and access come from the
 * member list on every request. Throws when the list cannot be read.
 */
export const currentMember = cache(async (): Promise<Member | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await readSession(token, process.env.SSC_SESSION_SECRET);
  if (!session) return null;
  // Never use a list read before this sign-in: someone registered a moment ago would not be on it.
  return memberOfSession(await listMembers({ since: (session.issuedAt + 1) * 1000 }), session);
});

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
