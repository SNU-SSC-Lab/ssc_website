import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GoogleMark } from "@/components/google-mark";
import { SectionPage } from "@/components/section-pages";
import { portalCopy } from "@/lib/portal-copy";
import { currentMember } from "@/lib/server/session";
import { isLocale } from "@/lib/site-data";
import { signOut } from "./actions";
import styles from "./portal.module.css";

type RouteProps = { params: Promise<{ locale: string }>; searchParams: Promise<{ login?: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: portalCopy[locale].title, robots: { index: false, follow: false } };
}

export default async function ServerPortal({ params, searchParams }: RouteProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = portalCopy[locale];
  const { login } = await searchParams;
  const member = await currentMember();
  const message = login ? copy.login[login] ?? copy.login.failed : null;

  return <SectionPage locale={locale} path="/server">
    <section className={`section-v2 ${styles.portal}`}>
      <div className="container">
        <p className="kicker">{copy.kicker}</p>
        <h1 className={styles.title}>{copy.title}</h1>
        {message && <p className={styles.alert} role="alert">{message}</p>}
        {!member && <>
          <p className={styles.lead}>{copy.lead}</p>
          <a className={styles.google} href={`/api/auth/google/login?locale=${locale}`}>
            <GoogleMark />
            <span>{copy.signIn}</span>
          </a>
        </>}
        {member && <div className={styles.card}>
          <h2>{copy.hello(member.display_name)}</h2>
          <p className={styles.muted}>{member.email}</p>
          <dl className={styles.facts}>
            <dt>{copy.account}</dt>
            <dd>{member.linux_account ?? "—"}</dd>
          </dl>
          <p>{member.linux_account ? copy.reserveSoon : copy.noAccount}</p>
          <div className="button-row">
            {member.role === "operator" && <Link className="button" href={`/${locale}/server/admin`}>{copy.admin}</Link>}
            <form action={signOut}>
              <input type="hidden" name="locale" value={locale} />
              <button className="button" type="submit">{copy.signOut}</button>
            </form>
          </div>
        </div>}
      </div>
    </section>
  </SectionPage>;
}
