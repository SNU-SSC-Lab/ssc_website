import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, tokenHash } from "@/lib/auth/oidc.mjs";
import { sessionMember, type SessionMember } from "@/lib/server/db";

/** The session token's hash, or null when the visitor has no session cookie. */
export async function sessionHash(): Promise<Buffer | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? tokenHash(token) : null;
}

/** The signed-in, active member (checked against the database on every request), or null. */
export async function currentMember(): Promise<SessionMember | null> {
  const hash = await sessionHash();
  return hash ? sessionMember(hash) : null;
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
