// The member list and the session of the Server Portal: pure helpers (no I/O), so they can be unit tested.
// The list is the Notion database "Members"; lib/server/members.ts reads it.

import { SignJWT, jwtVerify } from "jose";

export const SESSION_ISSUER = "ssc-portal";
export const MIN_SECRET_LENGTH = 32;

// Property names and types in Notion. A renamed or retyped column is an error, never a silently empty value.
const COLUMNS = {
  Name: "title", Email: "email", "Slack ID": "rich_text", Role: "select", "Server Account": "rich_text", Active: "checkbox",
};

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** One Notion page of the Members database -> a member. Throws when a column is missing or has another type. */
export function parseMember(page) {
  const value = {};
  for (const [name, type] of Object.entries(COLUMNS)) {
    const property = page?.properties?.[name];
    if (property?.type !== type) throw new Error(`Members database: column "${name}" must be of type ${type}`);
    value[name] = property[type];
  }
  const text = (parts) => (parts ?? []).map((part) => part.plain_text ?? "").join("").trim();
  const account = text(value["Server Account"]).toLowerCase();
  return {
    id: page.id,
    url: typeof page.url === "string" && page.url.startsWith("https://") ? page.url : null,
    display_name: text(value.Name),
    email: normalizeEmail(value.Email),
    role: value.Role?.name === "Organizer" ? "operator" : "member",
    linux_account: /^ssc\d{2}$/.test(account) ? account : null,
    active: value.Active === true,
  };
}

/**
 * Who may sign in with this verified email: { member } or { error }. The same email on two rows is refused,
 * because the rows could disagree about role or access.
 */
export function findByEmail(members, email) {
  const wanted = normalizeEmail(email);
  const found = wanted ? members.filter((member) => member.email === wanted) : [];
  if (found.length === 0) return { error: "not_registered" };
  if (found.length > 1) return { error: "duplicate" };
  return found[0].active ? { member: found[0] } : { error: "inactive" };
}

/** The member a session belongs to, as the list is now: same row, same email, still active. Otherwise null. */
export function memberOfSession(members, session) {
  const { member } = session ? findByEmail(members, session.email) : {};
  return member && member.id === session.id ? member : null;
}

const key = (secret) => {
  if (typeof secret !== "string" || secret.length < MIN_SECRET_LENGTH) throw new Error("SSC_SESSION_SECRET is missing or too short");
  return new TextEncoder().encode(secret);
};

/** The session cookie: a signed (HS256) statement of who signed in. Role and access are never read from it. */
export function signSession({ id, email }, secret, ttlSeconds, now = Math.floor(Date.now() / 1000)) {
  return new SignJWT({ email }).setProtectedHeader({ alg: "HS256" }).setIssuer(SESSION_ISSUER).setSubject(id)
    .setIssuedAt(now).setExpirationTime(now + ttlSeconds).sign(key(secret));
}

export async function readSession(token, secret) {
  const secretKey = key(secret);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"], issuer: SESSION_ISSUER, requiredClaims: ["sub", "iat", "exp", "email"],
    });
    return typeof payload.email === "string" ? { id: payload.sub, email: payload.email, issuedAt: payload.iat } : null;
  } catch {
    return null;
  }
}
