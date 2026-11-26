import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { LANGUAGE_COOKIE, pickLocale } from "@/lib/locale-choice.mjs";

export const dynamic = "force-dynamic";

/** "/" has no screen of its own: a remembered choice or the browser language decides, then redirect. */
export default async function Home() {
  const locale = pickLocale((await cookies()).get(LANGUAGE_COOKIE)?.value, (await headers()).get("accept-language"));
  redirect(`/${locale}`);
}
