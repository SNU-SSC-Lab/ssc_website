import { createRemoteJWKSet, jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import {
  FLOW_COOKIE, GOOGLE, SESSION_COOKIE, SESSION_TTL_SECONDS, checkClaims, decodeFlow, portalPath, randomToken, tokenHash,
} from "@/lib/auth/oidc.mjs";
import { login } from "@/lib/server/db";
import { sessionCookieOptions } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const jwks = createRemoteJWKSet(new URL(GOOGLE.jwks));

/**
 * Google redirects here with ?code&state. Checks the flow cookie, exchanges the code (PKCE), verifies the ID
 * token, then asks the database whether this Google account belongs to an active member (ssc.web_login).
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
  if (!clientId || !clientSecret) return new NextResponse("Sign-in is not configured", { status: 503 });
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

  const token = randomToken();
  const result = await login(identity.email, identity.sub, tokenHash(token), SESSION_TTL_SECONDS);
  if (result !== "ok") return done(result);
  const response = done(null);
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_TTL_SECONDS));
  return response;
}
