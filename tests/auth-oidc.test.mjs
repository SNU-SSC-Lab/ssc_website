import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkClaims, decodeFlow, encodeFlow, pkceChallenge, portalPath, safeLocale, startFlow, tokenHash,
} from "../lib/auth/oidc.mjs";

const clientId = "client-1.apps.googleusercontent.com";
const now = 1_800_000_000;
const good = {
  iss: "https://accounts.google.com", aud: clientId, exp: now + 300, nonce: "n-1", sub: "1234",
  email: " Alice@Example.com", email_verified: true, name: "Alice",
};

test("startFlow builds a PKCE authorization URL and a decodable flow", () => {
  const { flow, url } = startFlow({ clientId, redirectUri: "http://localhost:3000/api/auth/google/callback", locale: "en" });
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(u.searchParams.get("client_id"), clientId);
  assert.equal(u.searchParams.get("scope"), "openid email profile");
  assert.equal(u.searchParams.get("state"), flow.state);
  assert.equal(u.searchParams.get("nonce"), flow.nonce);
  assert.equal(u.searchParams.get("code_challenge_method"), "S256");
  assert.equal(u.searchParams.get("code_challenge"), pkceChallenge(flow.verifier));
  assert.deepEqual(decodeFlow(encodeFlow(flow)), flow);
  assert.equal(flow.locale, "en");
});

test("RFC 7636 PKCE example", () => {
  assert.equal(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("decodeFlow rejects tampered or missing cookies", () => {
  assert.equal(decodeFlow(undefined), null);
  assert.equal(decodeFlow("not-base64-json"), null);
  assert.equal(decodeFlow(encodeFlow({ state: "s", nonce: "", verifier: "v", locale: "ko" })), null);
});

test("checkClaims accepts a good token and normalizes the email", () => {
  assert.deepEqual(checkClaims(good, { clientId, nonce: "n-1", now }), { email: "alice@example.com", sub: "1234", name: "Alice" });
  assert.equal(checkClaims({ ...good, iss: "accounts.google.com" }, { clientId, nonce: "n-1", now }).sub, "1234");
});

test("checkClaims rejects wrong issuer, audience, nonce, expiry, unverified email", () => {
  const bad = (patch, error = "invalid_token") =>
    assert.equal(checkClaims({ ...good, ...patch }, { clientId, nonce: "n-1", now }).error, error);
  bad({ iss: "https://evil.example" });
  bad({ aud: "other-client" });
  bad({ nonce: "n-2" });
  bad({ exp: now - 1 });
  bad({ sub: "" });
  bad({ email: undefined }, "no_email");
  bad({ email_verified: false }, "email_unverified");
  assert.equal(checkClaims(good, { clientId, nonce: "", now }).error, "invalid_token");
});

test("helpers", () => {
  assert.equal(tokenHash("abc").length, 32);
  assert.equal(safeLocale("fr"), "ko");
  assert.equal(portalPath("en", null), "/en/server");
  assert.equal(portalPath("evil", "not_registered"), "/ko/server?login=not_registered");
});
