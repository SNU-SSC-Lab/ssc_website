// Google sign-in for the Server Portal: pure helpers (no I/O), so they can be unit tested.
// The flow is OpenID Connect authorization code + PKCE; the callback verifies the ID token signature with
// Google's JWKS (jose) and then checks the claims here.

import { createHash, randomBytes } from "node:crypto";

export const GOOGLE = {
  authorize: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  jwks: "https://www.googleapis.com/oauth2/v3/certs",
  issuers: ["https://accounts.google.com", "accounts.google.com"],
};

export const FLOW_COOKIE = "ssc_oauth";
export const SESSION_COOKIE = "ssc_session";
export const FLOW_TTL_SECONDS = 600;
export const SESSION_TTL_SECONDS = 7 * 24 * 3600;
const LOCALES = ["ko", "en"];

/** URL-safe random string (state, nonce, PKCE verifier, session token). */
export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

/** What the database stores instead of the session token. */
export function tokenHash(token) {
  return createHash("sha256").update(token, "utf8").digest();
}

export function pkceChallenge(verifier) {
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

/** Only the portal's own pages may be the place we return to after sign-in. */
export function safeLocale(value) {
  return LOCALES.includes(value) ? value : "ko";
}

/** A fresh flow: values kept in a short-lived httpOnly cookie and the matching Google URL. */
export function startFlow({ clientId, redirectUri, locale }) {
  const flow = { state: randomToken(), nonce: randomToken(), verifier: randomToken(48), locale: safeLocale(locale) };
  const url = new URL(GOOGLE.authorize);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: pkceChallenge(flow.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { flow, url: url.toString() };
}

export function encodeFlow(flow) {
  return Buffer.from(JSON.stringify(flow), "utf8").toString("base64url");
}

export function decodeFlow(value) {
  try {
    const flow = JSON.parse(Buffer.from(String(value ?? ""), "base64url").toString("utf8"));
    const ok = flow && ["state", "nonce", "verifier", "locale"].every((k) => typeof flow[k] === "string" && flow[k]);
    return ok ? flow : null;
  } catch {
    return null;
  }
}

/**
 * Claims of a signature-verified Google ID token -> { email, sub, name } or an error code.
 * jose already checks exp/nbf when verifying; iss/aud/nonce/email_verified are checked here as well so the
 * rule is in one tested place.
 */
export function checkClaims(claims, { clientId, nonce, now = Date.now() / 1000 }) {
  if (!claims || typeof claims !== "object") return { error: "invalid_token" };
  if (!GOOGLE.issuers.includes(claims.iss)) return { error: "invalid_token" };
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(clientId)) return { error: "invalid_token" };
  if (typeof claims.exp !== "number" || claims.exp <= now) return { error: "invalid_token" };
  if (!nonce || claims.nonce !== nonce) return { error: "invalid_token" };
  if (typeof claims.sub !== "string" || !claims.sub) return { error: "invalid_token" };
  if (typeof claims.email !== "string" || !claims.email.includes("@")) return { error: "no_email" };
  if (claims.email_verified !== true && claims.email_verified !== "true") return { error: "email_unverified" };
  return { email: claims.email.trim().toLowerCase(), sub: claims.sub, name: typeof claims.name === "string" ? claims.name : "" };
}

/** Results of ssc.web_login and callback failures -> the message key shown on the portal page. */
export const LOGIN_RESULTS = ["ok", "not_registered", "inactive", "account_mismatch"];

export function portalPath(locale, error) {
  const path = `/${safeLocale(locale)}/server`;
  return error ? `${path}?login=${encodeURIComponent(error)}` : path;
}
