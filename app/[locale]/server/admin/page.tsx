import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MemberAdmin } from "@/components/member-admin";
import { SectionPage } from "@/components/section-pages";
import { memberStats, plainCopy, portalCopy } from "@/lib/portal-copy";
import { listMembers } from "@/lib/server/db";
import { currentMember, sessionHash } from "@/lib/server/session";
import { isLocale } from "@/lib/site-data";
import { saveMember } from "../actions";
import styles from "../portal.module.css";

type RouteProps = { params: Promise<{ locale: string }>; searchParams: Promise<{ result?: string; member?: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: portalCopy[locale].adminTitle, robots: { index: false, follow: false } };
}

/** Organizer-only member table. The page check is for UX; ssc.op_members/op_update_member enforce the role. */
export default async function MembersAdmin({ params, searchParams }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = portalCopy[locale];
  const me = await currentMember();
  const hash = await sessionHash();
  if (!me || me.role !== "operator" || !hash) redirect(`/${locale}/server`);
  const rows = await listMembers(hash);
  const members = rows.map((m) => ({
    member_id: String(m.member_id), display_name: m.display_name, email: m.email, role: m.role,
    linux_account: m.linux_account, active: m.active, google_linked: m.google_linked,
  }));
  const stats = memberStats(members);
  const { result, member } = await searchParams;
  const message = result ? copy.result[result] ?? copy.result.invalid : null;
  const ok = result === "updated" || result === "unchanged";

  return <SectionPage locale={locale} path="/server/admin">
    <section className={`section-v2 ${styles.portal}`}>
      <div className={`container ${styles.intro}`}>
        <div>
          <Link className={styles.back} href={`/${locale}/server`}>← {copy.back}</Link>
          <p className="kicker">{copy.kicker}</p>
          <h1 className={styles.title}>{copy.adminTitle}</h1>
        </div>
        <p className={styles.lead}>{copy.adminLead}</p>
      </div>
      <div className="container">
        <dl className={`${styles.stats} ${styles.statsWide}`}>
          {(["total", "active", "pending", "operators"] as const).map((key) =>
            <div key={key}><dt>{copy.stats[key]}</dt><dd>{stats[key]}</dd></div>)}
        </dl>
        {message && <p className={ok ? styles.ok : styles.alert} role="status">{message}</p>}
        <MemberAdmin members={members} copy={plainCopy(copy)} locale={locale} save={saveMember} touched={member} />
      </div>
    </section>
  </SectionPage>;
}
