"use server";

// Server Actions are POST-only and Next checks Origin against Host, so they are the CSRF-safe way to change
// state here.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, safeLocale } from "@/lib/auth/oidc.mjs";
import { sessionCookieOptions } from "@/lib/server/session";

export async function signOut(formData: FormData) {
  const locale = safeLocale(String(formData.get("locale") ?? ""));
  (await cookies()).set(SESSION_COOKIE, "", sessionCookieOptions(0));
  redirect(`/${locale}/server`);
}
