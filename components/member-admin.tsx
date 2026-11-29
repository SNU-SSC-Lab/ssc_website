"use client";

import { useMemo, useState } from "react";
import type { AdminCopy } from "@/lib/portal-copy";
import styles from "@/app/[locale]/server/portal.module.css";

export type AdminMember = {
  member_id: string;
  display_name: string;
  email: string;
  role: "member" | "operator";
  linux_account: string | null;
  active: boolean;
  google_linked: boolean;
};

type Filter = "all" | "active" | "pending" | "operators" | "inactive";

const FILTERS: Record<Filter, (m: AdminMember) => boolean> = {
  all: () => true,
  active: (m) => m.active,
  pending: (m) => m.active && !m.linux_account,
  operators: (m) => m.active && m.role === "operator",
  inactive: (m) => !m.active,
};

/**
 * The organizer member table: search and filters are client-side over the rows the server sent; every save is a
 * Server Action (`save`) that re-checks the session and the organizer role in the database.
 */
export function MemberAdmin({ members, copy, locale, save, touched }: {
  members: AdminMember[]; copy: AdminCopy; locale: string; save: (data: FormData) => Promise<void>; touched?: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const counts = useMemo(() => Object.fromEntries(
    (Object.keys(FILTERS) as Filter[]).map((key) => [key, members.filter(FILTERS[key]).length])) as Record<Filter, number>,
  [members]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter(FILTERS[filter]).filter((m) => !q
      || [m.display_name, m.email, m.linux_account ?? ""].some((v) => v.toLowerCase().includes(q)));
  }, [members, filter, query]);

  if (members.length === 0) return <p className="empty-state">{copy.empty}</p>;

  return <div className={styles.admin}>
    <div className={styles.toolbar}>
      <label className={styles.search}>
        <span aria-hidden="true">⌕</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={copy.search} aria-label={copy.search} />
      </label>
      <div className={styles.filters} role="group" aria-label={copy.filters.all}>
        {(Object.keys(FILTERS) as Filter[]).map((key) =>
          <button key={key} type="button" aria-pressed={filter === key} className={filter === key ? styles.filterOn : undefined}
                  onClick={() => setFilter(key)}>
            {copy.filters[key]} <span>{counts[key]}</span>
          </button>)}
      </div>
    </div>

    {shown.length === 0 ? <p className="empty-state">{copy.noMatch}</p> :
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr>
            <th>{copy.columns.member}</th><th>{copy.columns.role}</th><th>{copy.columns.account}</th>
            <th>{copy.columns.active}</th><th>{copy.columns.google}</th><th><span className={styles.srOnly}>{copy.save}</span></th>
          </tr></thead>
          <tbody>
            {shown.map((m) => <MemberRow key={m.member_id} member={m} copy={copy} locale={locale} save={save}
                                         touched={touched === m.member_id} />)}
          </tbody>
        </table>
      </div>}
  </div>;
}

function MemberRow({ member, copy, locale, save, touched }: {
  member: AdminMember; copy: AdminCopy; locale: string; save: (data: FormData) => Promise<void>; touched: boolean;
}) {
  const [role, setRole] = useState(member.role);
  const [account, setAccount] = useState(member.linux_account ?? "");
  const [active, setActive] = useState(member.active);
  const dirty = role !== member.role || account.trim().toLowerCase() !== (member.linux_account ?? "") || active !== member.active;
  const form = `member-${member.member_id}`;
  const rowClass = [!member.active && styles.inactive, touched && styles.touched].filter(Boolean).join(" ") || undefined;

  return <tr className={rowClass}>
    <td data-label={copy.columns.member}>
      <div className={styles.who}>
        <strong>{member.display_name || "—"}</strong>
        <span>{member.email}</span>
      </div>
    </td>
    <td data-label={copy.columns.role}>
      <select name="role" form={form} value={role} onChange={(e) => setRole(e.target.value as AdminMember["role"])}
              aria-label={`${copy.columns.role} · ${member.display_name}`}>
        <option value="member">{copy.roles.member}</option>
        <option value="operator">{copy.roles.operator}</option>
      </select>
    </td>
    <td data-label={copy.columns.account}>
      <input name="linux_account" form={form} value={account} onChange={(e) => setAccount(e.target.value)}
             placeholder="ssc00" pattern="[sS][sS][cC][0-9]{2}" size={7} className={styles.mono}
             aria-label={`${copy.columns.account} · ${member.display_name}`} />
    </td>
    <td data-label={copy.columns.active}>
      <label className={styles.switch}>
        <input type="checkbox" name="active" form={form} checked={active} onChange={(e) => setActive(e.target.checked)}
               aria-label={`${copy.columns.active} · ${member.display_name}`} />
        <span aria-hidden="true" />
      </label>
      {!member.active && <span className={styles.badge} data-tone="muted">{copy.inactiveBadge}</span>}
    </td>
    <td data-label={copy.columns.google}>
      <span className={styles.badge} data-tone={member.google_linked ? "green" : "muted"}>
        {member.google_linked ? copy.linked : copy.notLinked}
      </span>
    </td>
    <td className={styles.saveCell}>
      <form id={form} action={save}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="member_id" value={member.member_id} />
        <button className={styles.saveButton} type="submit" disabled={!dirty}>{copy.save}</button>
      </form>
    </td>
  </tr>;
}
