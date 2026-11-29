import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GoogleMark } from "@/components/google-mark";
import { SectionPage } from "@/components/section-pages";
import { memberStats, portalCopy } from "@/lib/portal-copy";
import { listMembers } from "@/lib/server/db";
import { currentMember, sessionHash } from "@/lib/server/session";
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
  // where sign-in is not set up (no Google client or member database, e.g. the public Vercel site), the portal
  // says so instead of offering a button that would fail, and never touches the database
  const signInReady = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.SSC_WEB_DATABASE_URL);
  const member = signInReady ? await currentMember() : null;
  const message = login ? copy.login[login] ?? copy.login.failed : null;
  const hash = member?.role === "operator" ? await sessionHash() : null;
  const stats = hash ? memberStats(await listMembers(hash)) : null;

  return <SectionPage locale={locale} path="/server">
    <section className={`section-v2 ${styles.portal}`}>
      <div className={`container ${styles.intro}`}>
        <div>
          <p className="kicker">{copy.kicker}</p>
          <h1 className={styles.title}>{copy.title}</h1>
        </div>
        <p className={styles.lead}>{copy.lead}</p>
      </div>

      <div className="container">
        {message && <p className={styles.alert} role="alert">{message}</p>}

        {!member && <div className={styles.signIn}>
          <h2>{copy.signInTitle}</h2>
          <p>{copy.signInBody}</p>
          {signInReady ? <>
            <a className={styles.google} href={`/api/auth/google/login?locale=${locale}`}>
              <GoogleMark />
              <span>{copy.signIn}</span>
            </a>
            <small>{copy.signInNote}</small>
          </> : <small>{copy.signInSoon}</small>}
        </div>}

        {member && <div className={styles.grid}>
          <article className={`${styles.card} ${styles.accountCard}`}>
            <header className={styles.cardHead}>
              <span className={styles.cardLabel}>{copy.cards.account}</span>
              <span className={styles.badge} data-tone={member.role === "operator" ? "blue" : "muted"}>{copy.role[member.role]}</span>
            </header>
            <h2 className={styles.name}>{copy.hello(member.display_name)}</h2>
            <p className={styles.muted}>{member.email}</p>
            <div className={styles.accountRow}>
              <span>{copy.account}</span>
              {member.linux_account
                ? <strong className={styles.mono}>{member.linux_account}</strong>
                : <span className={styles.badge} data-tone="amber">{copy.pending}</span>}
            </div>
            {!member.linux_account && <p className={styles.note}>{copy.noAccount}</p>}
            <form action={signOut} className={styles.cardFoot}>
              <input type="hidden" name="locale" value={locale} />
              <button className={styles.ghostButton} type="submit">{copy.signOut}</button>
            </form>
          </article>

          <article className={styles.card}>
            <header className={styles.cardHead}>
              <span className={styles.cardLabel}>{copy.cards.reserve}</span>
              <span className={styles.badge} data-tone="cyan">{copy.soon}</span>
            </header>
            <p className={styles.body}>{copy.reserveBody}</p>
            <ul className={styles.points}>
              {copy.reservePoints.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </article>

          {stats ? <article className={styles.card}>
            <header className={styles.cardHead}>
              <span className={styles.cardLabel}>{copy.cards.admin}</span>
            </header>
            <p className={styles.body}>{copy.adminBody}</p>
            <dl className={styles.stats}>
              {(["total", "active", "pending", "operators"] as const).map((key) =>
                <div key={key}><dt>{copy.stats[key]}</dt><dd>{stats[key]}</dd></div>)}
            </dl>
            <Link className={styles.linkButton} href={`/${locale}/server/admin`}>{copy.adminLink} →</Link>
          </article> : <article className={styles.card}>
            <header className={styles.cardHead}>
              <span className={styles.cardLabel}>{copy.cards.help}</span>
            </header>
            <ul className={styles.points}>
              {copy.helpItems.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>}
        </div>}
      </div>
    </section>
  </SectionPage>;
}
