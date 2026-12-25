# Server Portal database (members & login) — retired for login

> **2026-12-25: the website no longer uses this database.** The member list is the Notion database *Members*
> and sign-in reads it directly ([docs/server-portal-login.md](../docs/server-portal-login.md)). The schema and
> scripts stay here for reference until the old database is shut down.

Postgres (Supabase Free for the PoC). Schema `ssc`, created by `db/migrations/*.sql`.

## Model

| Who | Connects as | May do |
| --- | --- | --- |
| Website (Vercel / `npm run dev`) | `ssc_web_app` ∈ `ssc_web` | `ssc.web_login`, `web_session`, `web_logout`, `op_members`, `op_update_member` |
| AX server | `ssc_ax_app` ∈ `ssc_ax` | `ssc.ax_register_member`, `ax_set_active`, `ax_members` |
| Migrations, first organizer | owner (`postgres`) | everything |

- No role has table privileges; every read/write is a `SECURITY DEFINER` function. RLS is on with no policies.
- Organizer rights = `members.role = 'operator'`, checked inside `op_*` from the session.
- Login: Google account whose email equals the member's registered **Slack profile email**; the first login
  links the Google account (`google_sub`), later logins must use the same one. Unknown/inactive → no session.
- Sessions: random token in an httpOnly cookie, only its SHA-256 is stored; 7 days; deleted on logout and when
  the member is deactivated.
- `ssc` is not in Supabase's exposed schemas, and `anon`/`authenticated` have no grants in it.

## Setup (once per database)

`.env.local` (gitignored) needs `DATABASE_URL` = the owner connection (Supabase → Connect → **Session pooler**).

```bash
node --env-file=.env.local scripts/db-migrate.mjs             # schema, functions, grants
node --env-file=.env.local scripts/db-roles.mjs               # login roles; writes SSC_WEB_DATABASE_URL to .env.local
                                                              #   and SSC_RESERVE_DB_URL to .env.ax.local (for AX)
node --env-file=.env.local scripts/db-bootstrap-operator.mjs <SlackUserID> <slack-email> "<name>"
```

Then add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` to `.env.local` and run `npm run dev` → `/ko/server`.
Running `db-roles.mjs` again rotates both passwords (update Vercel and the AX secret afterwards).

## Tests

```bash
docker run -d --name ssc-pg-test -e POSTGRES_PASSWORD=test -p 55432:5432 postgres:17-alpine
SSC_TEST_DATABASE_URL=postgres://postgres:test@localhost:55432/postgres node --test tests/db-members.test.mjs
```

Without `SSC_TEST_DATABASE_URL` the DB test is skipped.
