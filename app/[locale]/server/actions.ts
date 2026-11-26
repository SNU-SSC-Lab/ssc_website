"use server";

// Server Actions are POST-only and Next checks Origin against Host, so they are the CSRF-safe way to change
// state here. Each action re-checks the session in the database; the operator check is inside the SQL function.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, safeLocale } from "@/lib/auth/oidc.mjs";
import { logout, updateMember, type Role } from "@/lib/server/db";
import { sessionCookieOptions, sessionHash } from "@/lib/server/session";

export async function signOut(formData: FormData) {
  const locale = safeLocale(String(formData.get("locale") ?? ""));
  const hash = await sessionHash();
  if (hash) await logout(hash);
  (await cookies()).set(SESSION_COOKIE, "", sessionCookieOptions(0));
  redirect(`/${locale}/server`);
}

const ROLES: Role[] = ["member", "operator"];

export async function saveMember(formData: FormData) {
  const locale = safeLocale(String(formData.get("locale") ?? ""));
  const hash = await sessionHash();
  if (!hash) redirect(`/${locale}/server`);
  const memberId = String(formData.get("member_id") ?? "");
  const role = String(formData.get("role") ?? "") as Role;
  const account = String(formData.get("linux_account") ?? "").trim().toLowerCase();
  const active = formData.get("active") === "on";
  let result: string;
  if (!/^\d+$/.test(memberId) || !ROLES.includes(role)) {
    result = "invalid";
  } else if (account && !/^ssc\d{2}$/.test(account)) {
    result = "invalid_account";
  } else {
    try {
      result = await updateMember(hash, memberId, role, account, active);
    } catch (error) {
      if ((error as { code?: string }).code === "42501") redirect(`/${locale}/server`);
      throw error;
    }
  }
  redirect(`/${locale}/server/admin?result=${encodeURIComponent(result)}&member=${encodeURIComponent(memberId)}`);
}
