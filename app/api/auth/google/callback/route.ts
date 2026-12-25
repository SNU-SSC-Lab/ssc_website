import { createRemoteJWKSet, jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { findByEmail, signSession } from "@/lib/auth/members.mjs";
import {
  FLOW_COOKIE, GOOGLE, SESSION_COOKIE, SESSION_TTL_SECONDS, checkClaims, decodeFlow, portalPath,
} from "@/lib/auth/oidc.mjs";
import { listMembers, signInReady } from "@/lib/server/members";
import { sessionCookieOptions } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const jwks = createRemoteJWKSet(new URL(GOOGLE.jwks));

/**
 * Google redirects here with ?code&state. Checks the flow cookie, exchanges the code (PKCE), verifies the ID
 * token, then looks the verified email up in the Notion member list (read fresh, not from the cache).
 * Unknown or inactive accounts get no session. No Google tokens are stored.
 */
export async function GET(request: NextRequest) {
  const flow = decodeFlow(request.cookies.get(FLOW_COOKIE)?.value);
  const params = request.nextUrl.searchParams;
  const done = (error: string | null) => {
    const response = NextResponse.redirect(new URL(portalPath(flow?.locale, error), request.nextUrl.origin));
    response.cookies.set(FLOW_COOKIE, "", { ...sessionCookieOptions(0), path: "/api/auth/google" });
    return response;
  };

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!signInReady() || !clientId || !clientSecret) return new NextResponse("Sign-in is not configured", { status: 503 });
  if (!flow || !params.get("state") || params.get("state") !== flow.state) return done("expired");
  if (params.get("error")) return done("cancelled");
  const code = params.get("code");
  if (!code) return done("expired");

  const exchange = await fetch(GOOGLE.token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: new URL("/api/auth/google/callback", request.nextUrl.origin).toString(),
      grant_type: "authorization_code",
      code_verifier: flow.verifier,
    }),
    cache: "no-store",
  });
  if (!exchange.ok) return done("failed");
  const { id_token: idToken } = (await exchange.json()) as { id_token?: string };
  if (!idToken) return done("failed");

  let claims;
  try {
    ({ payload: claims } = await jwtVerify(idToken, jwks, { issuer: GOOGLE.issuers, audience: clientId }));
  } catch {
    return done("failed");
  }
  const identity = checkClaims(claims, { clientId, nonce: flow.nonce });
  if ("error" in identity) return done(identity.error ?? "failed");

  let members;
  try {
    members = await listMembers({ since: Infinity });
  } catch (error) {
    console.error("portal sign-in: member list unavailable:", (error as Error).message);
    return done("unavailable");
  }
  const { member, error } = findByEmail(members, identity.email);
  if (!member) return done(error ?? "failed");
  const token = await signSession(member, process.env.SSC_SESSION_SECRET, SESSION_TTL_SECONDS);
  const response = done(null);
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_TTL_SECONDS));
  return response;
}
