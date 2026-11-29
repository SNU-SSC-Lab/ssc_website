// Registers the first organizer, who cannot come in through the Slack join button (they are already in Slack).
//   node --env-file=.env.local scripts/db-bootstrap-operator.mjs <SlackUserID> <slack-profile-email> "<display name>"
// Uses the owner connection (DATABASE_URL). Values come from the command line and are never stored in Git.

import postgres from "postgres";

const [slackId, email, name = ""] = process.argv.slice(2);
if (!process.env.DATABASE_URL || !slackId || !email) {
  console.error('usage: node --env-file=.env.local scripts/db-bootstrap-operator.mjs <SlackUserID> <email> "<name>"');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1, onnotice: () => {} });
try {
  const [row] = await sql`
    insert into ssc.members (slack_user_id, email, display_name, role, updated_by)
    values (${slackId}, ${email.trim().toLowerCase()}, ${name}, 'operator', 'bootstrap')
    on conflict (slack_user_id) do update set role = 'operator', active = true, updated_at = now(), updated_by = 'bootstrap'
    returning id`;
  await sql`insert into ssc.member_events (member_id, actor, action) values (${row.id}, 'bootstrap', 'operator')`;
  console.log("organizer registered");
} finally {
  await sql.end();
}
