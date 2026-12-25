import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MemberAdmin } from "@/components/member-admin";
import { PageHead } from "@/components/page-head";
import { SectionPage } from "@/components/section-pages";
import { portalPath } from "@/lib/auth/oidc.mjs";
import { memberStats, plainCopy, portalCopy } from "@/lib/portal-copy";
import { listMembers, signInReady, type Member } from "@/lib/server/members";
import { currentMember } from "@/lib/server/session";
import { isLocale } from "@/lib/site-data";
import styles from "../portal.module.css";

type RouteProps = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: portalCopy[locale].adminTitle, robots: { index: false, follow: false } };
}

/** Organizer-only, read-only member table. Members are edited in Notion; this check is what keeps others out. */
export default async function MembersAdmin({ params }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = portalCopy[locale];
  if (!signInReady()) redirect(`/${locale}/server`);
  let me: Member | null;
  let rows: Member[] = [];
  try {
    me = await currentMember();
    if (me?.role === "operator") rows = await listMembers();
  } catch (error) {
    console.error("portal members: member list unavailable:", (error as Error).message);
    redirect(portalPath(locale, "unavailable"));
  }
  if (me?.role !== "operator") redirect(`/${locale}/server`);
  const stats = memberStats(rows);

  return <SectionPage locale={locale} path="/server/admin">
    <PageHead id="admin-title" label={<><Link className="ds-back" href={`/${locale}/server`} aria-label={copy.back}>{copy.kicker}</Link> / MEMBERS</>}
      title={copy.adminTitle} lead={copy.adminLead} />
    <section className={`section-v2 ${styles.portal}`}>
      <div className="container">
        <dl className={`${styles.stats} ${styles.statsWide}`}>
          {(["total", "active", "pending", "operators"] as const).map((key) =>
            <div key={key}><dt>{copy.stats[key]}</dt><dd>{stats[key]}</dd></div>)}
        </dl>
        <MemberAdmin members={rows} copy={plainCopy(copy)} />
      </div>
    </section>
  </SectionPage>;
}
