// Integration test for db/migrations against a real Postgres. Skipped unless SSC_TEST_DATABASE_URL points at a
// server where the user may create databases and roles (e.g. a local Docker postgres). Each run uses a fresh
// database. Synthetic Slack IDs and emails only.
//   SSC_TEST_DATABASE_URL=postgres://postgres:test@localhost:55432/postgres node --test tests/db-members.test.mjs

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, describe, test } from "node:test";
import postgres from "postgres";
import { migrate } from "../scripts/db-migrate.mjs";
import { createHash } from "node:crypto";

const base = process.env.SSC_TEST_DATABASE_URL;
const skip = !base && "SSC_TEST_DATABASE_URL not set";

describe("members schema and RBAC", { skip }, () => {
  const name = `ssc_test_${randomBytes(4).toString("hex")}`;
  let admin, owner;

  // Run one statement as a group role, the way its login role would.
  async function as(role, fn) {
    return owner.begin(async (tx) => {
      await tx.unsafe(`set local role ${role}`);
      return fn(tx);
    });
  }
  const web = (fn) => as("ssc_web", fn);
  const ax = (fn) => as("ssc_ax", fn);
  const hash = (t) => createHash("sha256").update(t, "utf8").digest();
  const DAY = "1 day";

  before(async () => {
    admin = postgres(base, { max: 1, onnotice: () => {} });
    await admin.unsafe(`create database ${name}`);
    await admin.unsafe(`do $$ begin create role ssc_test_nobody nologin; exception when duplicate_object then null; end $$`);
    const url = new URL(base);
    url.pathname = `/${name}`;
    await migrate(url.toString(), { log: () => {} });
    owner = postgres(url.toString(), { max: 1, prepare: false, onnotice: () => {} });
  });

  after(async () => {
    await owner?.end();
    await admin?.unsafe(`drop database if exists ${name} with (force)`);
    await admin?.end();
  });

  test("migrations are idempotent", async () => {
    const url = new URL(base);
    url.pathname = `/${name}`;
    const logs = [];
    await migrate(url.toString(), { log: (l) => logs.push(l) });
    assert.deepEqual(logs, []);
  });

  test("no role reads tables directly; an unrelated role (like Supabase anon) cannot even call functions", async () => {
    for (const role of ["ssc_web", "ssc_ax", "ssc_test_nobody"]) {
      await assert.rejects(as(role, (tx) => tx`select * from ssc.members`), (e) => e.code === "42501");
      await assert.rejects(as(role, (tx) => tx`select * from ssc.sessions`), (e) => e.code === "42501");
    }
    await assert.rejects(as("ssc_test_nobody", (tx) => tx`select * from ssc.web_session(${hash("x")})`),
      (e) => e.code === "42501");
  });

  test("each role may call only its own functions", async () => {
    await assert.rejects(web((tx) => tx`select ssc.ax_register_member('U0WEB', 'w@example.com', 'W', 'U0OPS')`),
      (e) => e.code === "42501");
    await assert.rejects(web((tx) => tx`select * from ssc.ax_members()`), (e) => e.code === "42501");
    await assert.rejects(ax((tx) => tx`select ssc.web_login('a@example.com', 'sub', ${hash("x")}, ${DAY}::interval)`),
      (e) => e.code === "42501");
    await assert.rejects(ax((tx) => tx`select * from ssc.op_members(${hash("x")})`), (e) => e.code === "42501");
    await assert.rejects(ax((tx) => tx`select ssc._session_member(${hash("x")})`), (e) => e.code === "42501");
  });

  test("join button -> login -> organizer screen -> deactivate", async () => {
    const reg = (id, email, name) => ax((tx) => tx`select ssc.ax_register_member(${id}, ${email}, ${name}, 'U0OPS') as r`)
      .then(([row]) => row.r);
    const login = (email, sub, token) =>
      web((tx) => tx`select ssc.web_login(${email}, ${sub}, ${hash(token)}, ${DAY}::interval) as r`).then(([row]) => row.r);
    const session = (token) => web((tx) => tx`select * from ssc.web_session(${hash(token)})`);

    assert.equal(await reg("U0ALICE", "Alice@Example.com ", "Alice"), "created");
    assert.equal(await reg("U0ALICE", "alice@example.com", "Alice"), "unchanged");
    assert.equal(await reg("U0BOB", "alice@example.com", "Bob"), "email_taken");
    assert.equal(await reg("U0BOB", "bob@example.com", "Bob"), "created");

    assert.equal(await login("nobody@example.com", "g-0", "t0"), "not_registered");
    assert.equal(await login("ALICE@example.com", "g-alice", "t-alice"), "ok");
    const [me] = await session("t-alice");
    assert.equal(me.email, "alice@example.com");
    assert.equal(me.role, "member");
    assert.equal(me.linux_account, null);   // may log in without a server account
    assert.equal(await login("alice@example.com", "g-other", "t1"), "account_mismatch");
    assert.equal(await login("bob@example.com", "g-alice", "t2"), "account_mismatch");  // one Google account, one member

    // a member is not an organizer
    await assert.rejects(web((tx) => tx`select * from ssc.op_members(${hash("t-alice")})`), (e) => e.code === "42501");

    // bootstrap the first organizer the way db/README.md describes
    await owner`update ssc.members set role = 'operator', updated_by = 'bootstrap' where slack_user_id = 'U0ALICE'`;
    const rows = await web((tx) => tx`select * from ssc.op_members(${hash("t-alice")})`);
    assert.equal(rows.length, 2);
    const bob = rows.find((r) => r.slack_user_id === "U0BOB");
    const alice = rows.find((r) => r.slack_user_id === "U0ALICE");
    const update = (id, role, account, active) => web((tx) =>
      tx`select ssc.op_update_member(${hash("t-alice")}, ${id}::bigint, ${role}::ssc.member_role, ${account}, ${active}) as r`)
      .then(([row]) => row.r);

    assert.equal(await update(bob.member_id, "member", "SSC07", true), "updated");
    assert.equal(await update(bob.member_id, "member", "ssc07", true), "unchanged");
    assert.equal(await update(alice.member_id, "operator", "ssc07", true), "account_taken");
    assert.equal(await update(alice.member_id, "member", null, true), "last_operator");
    assert.equal(await update("999999", "member", null, true), "not_found");

    const [cache] = await ax((tx) => tx`select * from ssc.ax_members() where slack_user_id = 'U0BOB'`);
    assert.deepEqual({ ...cache }, { slack_user_id: "U0BOB", display_name: "Bob", role: "member", linux_account: "ssc07", active: true });

    // Bob signs in, then Slack deactivates him and an organizer presses [비활성]
    assert.equal(await login("bob@example.com", "g-bob", "t-bob"), "ok");
    assert.equal((await session("t-bob")).length, 1);
    assert.equal(await ax((tx) => tx`select ssc.ax_set_active('U0BOB', false, 'U0OPS') as r`).then(([r]) => r.r), "updated");
    assert.equal((await session("t-bob")).length, 0);        // sessions end at once
    assert.equal(await login("bob@example.com", "g-bob", "t-bob2"), "inactive");
    assert.equal(await ax((tx) => tx`select ssc.ax_set_active('U0ALICE', false, 'U0OPS') as r`).then(([r]) => r.r), "last_operator");
    assert.equal(await ax((tx) => tx`select ssc.ax_set_active('U0NONE', false, 'U0OPS') as r`).then(([r]) => r.r), "not_found");

    // he rejoins: [등록] reactivates and keeps his server account
    assert.equal(await reg("U0BOB", "bob@example.com", "Bob"), "reactivated");
    assert.equal(await login("bob@example.com", "g-bob", "t-bob3"), "ok");

    // a changed Slack email unlinks the Google account, so the next login links again
    assert.equal(await reg("U0BOB", "bob.new@example.com", "Bob"), "updated");
    assert.equal(await login("bob.new@example.com", "g-bob-new", "t-bob4"), "ok");

    // logout ends the session
    await web((tx) => tx`select ssc.web_logout(${hash("t-bob4")})`);
    assert.equal((await session("t-bob4")).length, 0);

    const events = await owner`select action from ssc.member_events order by id`;
    assert.ok(events.length >= 6);
  });

  test("expired sessions are not valid", async () => {
    await owner`insert into ssc.members (slack_user_id, email, updated_by) values ('U0CAROL', 'carol@example.com', 'test')`;
    assert.equal(await web((tx) => tx`select ssc.web_login('carol@example.com', 'g-carol', ${hash("t-c")}, '1 second'::interval) as r`)
      .then(([r]) => r.r), "ok");
    await owner`update ssc.sessions set expires_at = now() - interval '1 second'`;
    assert.equal((await web((tx) => tx`select * from ssc.web_session(${hash("t-c")})`)).length, 0);
  });
});
