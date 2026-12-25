"use client";

import { useMemo, useState } from "react";
import type { AdminCopy } from "@/lib/portal-copy";
import styles from "@/app/[locale]/server/portal.module.css";

export type AdminMember = {
  id: string;
  url: string | null;
  display_name: string;
  email: string;
  role: "member" | "operator";
  linux_account: string | null;
  active: boolean;
};

type Filter = "all" | "active" | "pending" | "operators" | "inactive";

const FILTERS: Record<Filter, (m: AdminMember) => boolean> = {
  all: () => true,
  active: (m) => m.active,
  pending: (m) => m.active && !m.linux_account,
  operators: (m) => m.active && m.role === "operator",
  inactive: (m) => !m.active,
};

/** The organizer member table: search and filters are client-side over the rows the server sent. Read-only. */
export function MemberAdmin({ members, copy }: { members: AdminMember[]; copy: AdminCopy }) {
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
            <th>{copy.columns.active}</th><th>{copy.columns.edit}</th>
          </tr></thead>
          <tbody>
            {shown.map((m) => <MemberRow key={m.id} member={m} copy={copy} />)}
          </tbody>
        </table>
      </div>}
  </div>;
}

function MemberRow({ member, copy }: { member: AdminMember; copy: AdminCopy }) {
  return <tr className={member.active ? undefined : styles.inactive}>
    <td data-label={copy.columns.member}>
      <div className={styles.who}>
        <strong>{member.display_name || "—"}</strong>
        <span>{member.email || "—"}</span>
      </div>
    </td>
    <td data-label={copy.columns.role}>{copy.roles[member.role]}</td>
    <td data-label={copy.columns.account}><span className={styles.mono}>{member.linux_account ?? "—"}</span></td>
    <td data-label={copy.columns.active}>
      <span className={styles.badge} data-tone={member.active ? "green" : "muted"}>
        {member.active ? copy.activeBadge : copy.inactiveBadge}
      </span>
    </td>
    <td data-label={copy.columns.edit}>
      {member.url ? <a className={styles.rowLink} href={member.url} target="_blank" rel="noreferrer"
                       aria-label={`${copy.edit} · ${member.display_name}`}>{copy.edit} ↗</a> : "—"}
    </td>
  </tr>;
}
