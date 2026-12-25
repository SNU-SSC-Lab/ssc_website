import assert from "node:assert/strict";
import { test } from "node:test";
import { SignJWT } from "jose";
import { findByEmail, memberOfSession, parseMember, readSession, signSession } from "../lib/auth/members.mjs";

const SECRET = "test-only-secret-".repeat(3);
const text = (value) => (value ? [{ plain_text: value }] : []);
const page = ({ id = "p1", name = "Alice", email = "alice@example.com", role = "Member", account = "ssc01", active = true } = {}) => ({
  id, url: `https://app.notion.com/p/${id}`,
  properties: {
    Name: { type: "title", title: text(name) },
    Email: { type: "email", email },
    "Slack ID": { type: "rich_text", rich_text: text("U0000001") },
    Role: { type: "select", select: role ? { name: role } : null },
    "Server Account": { type: "rich_text", rich_text: text(account) },
    Active: { type: "checkbox", checkbox: active },
  },
});
const member = (options) => parseMember(page(options));

test("parseMember reads a row and normalizes it", () => {
  assert.deepEqual(member({ email: " Alice@Example.com ", account: "SSC07", role: "Organizer" }), {
    id: "p1", url: "https://app.notion.com/p/p1", display_name: "Alice", email: "alice@example.com",
    role: "operator", linux_account: "ssc07", active: true,
  });
});

test("parseMember gives the least access when a value is empty or unknown", () => {
  const row = member({ role: null, account: "root", active: false, email: null });
  assert.equal(row.role, "member");
  assert.equal(member({ role: "organizer?" }).role, "member");
  assert.equal(row.linux_account, null);
  assert.equal(row.active, false);
  assert.equal(row.email, "");
});

test("parseMember refuses a renamed or retyped column", () => {
  const renamed = page();
  delete renamed.properties.Active;
  assert.throws(() => parseMember(renamed), /"Active"/);
  const retyped = page();
  retyped.properties.Email = { type: "rich_text", rich_text: text("a@b.c") };
  assert.throws(() => parseMember(retyped), /"Email"/);
});

test("findByEmail lets in only one active row with that email", () => {
  const list = [member(), member({ id: "p2", email: "bob@example.com", active: false }), member({ id: "p3", email: null })];
  assert.equal(findByEmail(list, "ALICE@example.com").member.id, "p1");
  assert.deepEqual(findByEmail(list, "bob@example.com"), { error: "inactive" });
  assert.deepEqual(findByEmail(list, "eve@example.com"), { error: "not_registered" });
  assert.deepEqual(findByEmail(list, ""), { error: "not_registered" });   // must not match the row without an email
  assert.deepEqual(findByEmail([...list, member({ id: "p4" })], "alice@example.com"), { error: "duplicate" });
});

test("memberOfSession follows the list, not the cookie", () => {
  const session = { id: "p1", email: "alice@example.com" };
  assert.equal(memberOfSession([member({ role: "Organizer" })], session).role, "operator");
  assert.equal(memberOfSession([member({ active: false })], session), null);
  assert.equal(memberOfSession([member({ email: "new@example.com" })], session), null);
  assert.equal(memberOfSession([member({ id: "p9" })], session), null);
  assert.equal(memberOfSession([], session), null);
  assert.equal(memberOfSession([member()], null), null);
});

test("sessions: round trip, expiry, tampering, other keys and algorithms", async () => {
  const who = { id: "p1", email: "alice@example.com" };
  const token = await signSession(who, SECRET, 60);
  const { issuedAt, ...read } = await readSession(token, SECRET);
  assert.deepEqual(read, who);
  assert.ok(Math.abs(issuedAt - Date.now() / 1000) < 5);
  assert.equal(await readSession(undefined, SECRET), null);
  assert.equal(await readSession("old-random-token", SECRET), null);
  assert.equal(await readSession(token, SECRET.toUpperCase()), null);
  const [head, , signature] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ iss: "ssc-portal", sub: "p2", email: "x@example.com", exp: 9e9 })).toString("base64url");
  assert.equal(await readSession(`${head}.${forged}.${signature}`, SECRET), null);
  const none = Buffer.from('{"alg":"none"}').toString("base64url");
  assert.equal(await readSession(`${none}.${forged}.`, SECRET), null);
  assert.equal(await readSession(await signSession(who, SECRET, 60, 1_000), SECRET), null);
  const noExpiry = await new SignJWT({ email: who.email }).setProtectedHeader({ alg: "HS256" }).setIssuer("ssc-portal")
    .setSubject("p1").sign(new TextEncoder().encode(SECRET));
  assert.equal(await readSession(noExpiry, SECRET), null);
  await assert.rejects(async () => readSession(token, "short"), /SSC_SESSION_SECRET/);
});
