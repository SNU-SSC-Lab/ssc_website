import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SectionPage } from "@/components/section-pages";
import { portalCopy } from "@/lib/portal-copy";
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
  const members = await listMembers(hash);
  const { result, member } = await searchParams;
  const message = result ? copy.result[result] ?? copy.result.invalid : null;

  return <SectionPage locale={locale} path="/server/admin">
    <section className={`section-v2 ${styles.portal}`}>
      <div className="container">
        <p className="kicker">{copy.kicker}</p>
        <h1 className={styles.title}>{copy.adminTitle}</h1>
        <p className={styles.lead}>{copy.adminLead}</p>
        <p><Link href={`/${locale}/server`}>← {copy.back}</Link></p>
        {message && <p className={result === "updated" || result === "unchanged" ? styles.ok : styles.alert} role="status">{message}</p>}
        {members.length === 0 ? <p className="empty-state">{copy.empty}</p> :
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr>
                <th>{copy.columns.name}</th><th>{copy.columns.email}</th><th>{copy.columns.role}</th>
                <th>{copy.columns.account}</th><th>{copy.columns.active}</th><th>{copy.columns.google}</th><th />
              </tr></thead>
              <tbody>
                {members.map((m) => {
                  const form = `member-${m.member_id}`;
                  return <tr key={m.member_id} className={[!m.active && styles.inactive, member === m.member_id && styles.touched].filter(Boolean).join(" ")}>
                    <td>{m.display_name || "—"}</td>
                    <td>{m.email}</td>
                    <td>
                      <select name="role" form={form} defaultValue={m.role} aria-label={copy.columns.role}>
                        <option value="member">{copy.roles.member}</option>
                        <option value="operator">{copy.roles.operator}</option>
                      </select>
                    </td>
                    <td><input name="linux_account" form={form} defaultValue={m.linux_account ?? ""} placeholder="ssc00"
                               pattern="ssc[0-9]{2}" size={6} aria-label={copy.columns.account} /></td>
                    <td><input type="checkbox" name="active" form={form} defaultChecked={m.active} aria-label={copy.columns.active} /></td>
                    <td>{m.google_linked ? copy.linked : copy.notLinked}</td>
                    <td>
                      <form id={form} action={saveMember}>
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="member_id" value={m.member_id} />
                        <button className="button" type="submit">{copy.save}</button>
                      </form>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>}
      </div>
    </section>
  </SectionPage>;
}
