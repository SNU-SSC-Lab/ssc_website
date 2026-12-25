import { PageHead } from "@/components/page-head";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { filterCompleteMemberEntries } from "@/lib/member-directory.mjs";
import { memberGroups, type Locale } from "@/lib/site-data";

// Members as a directory in the datasheet: a spec block, then each group as a numbered table of names (no cards).
export function MembersPage({ locale }: { locale: Locale }) {
  const groups = memberGroups.map((group) => ({ group, members: filterCompleteMemberEntries(group.members) as typeof group.members }))
    .filter(({ members }) => members.length > 0);
  const total = groups.reduce((n, { members }) => n + members.length, 0);
  const active = groups.filter(({ group }) => group.key !== "past").reduce((n, { members }) => n + members.length, 0);
  const leaders = groups.find(({ group }) => group.key === "leadership")?.members.length ?? 0;
  // English only, in both languages (like a lab's Members tab).
  const copy = { title: "The people who learn,\nbuild, and connect together.", lead: "Different disciplines and perspectives come together to shape SSC's next circuit.", past: "The people who helped shape SSC's beginning." };
  const spec: [string, string][] = [["DIRECTORY", String(total)], ["ACTIVE", String(active)], ["LEADERSHIP", String(leaders).padStart(2, "0")], ["GROUPS", String(groups.length).padStart(2, "0")]];

  return <><SiteHeader locale={locale} path="/members" /><main className="ds-page members-v3">
    <PageHead id="members-title" label="7 / MEMBERS" title={copy.title} lead={copy.lead} spec={spec} />
    {groups.map(({ group, members }, gi) => {
      const lead = group.key === "leadership", past = group.key === "past";
      return <section className={`ds-section ds-roster-block${past ? " is-past" : ""}`} key={group.key} aria-labelledby={`members-${group.key}`}><div className="container">
        <header className="ds-section__head ds-roster-block__head">
          <div><p className="eyebrow">7.{gi + 1} / {group.label}</p><h2 id={`members-${group.key}`}>{group.title[locale]}</h2></div>
          <p>{past ? copy.past : `${members.length} ${members.length === 1 ? "person" : "people"}`}</p>
        </header>
        <ol className={`ds-roster${lead ? " ds-roster--lead" : ""}`}>
          {members.map(([name, roleKo, roleEn], i) => <li key={name}>
            <span className="ds-roster__n">{`7.${gi + 1}.${i + 1}`}</span>
            <h3>{name}</h3>
            <p>{roleEn ?? roleKo ?? "Member"}</p>
          </li>)}
        </ol>
      </div></section>;
    })}
  </main><SiteFooter locale={locale} includeEmail={false} /></>;
}
