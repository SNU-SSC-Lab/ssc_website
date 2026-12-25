import { NextResponse, type NextRequest } from "next/server";
import { FLOW_COOKIE, FLOW_TTL_SECONDS, encodeFlow, startFlow } from "@/lib/auth/oidc.mjs";
import { signInReady } from "@/lib/server/members";
import { sessionCookieOptions } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Starts Google sign-in: keeps state, nonce and the PKCE verifier in a short-lived httpOnly cookie. */
export function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !signInReady()) return new NextResponse("Sign-in is not configured", { status: 503 });
  const redirectUri = new URL("/api/auth/google/callback", request.nextUrl.origin).toString();
  const { flow, url } = startFlow({ clientId, redirectUri, locale: request.nextUrl.searchParams.get("locale") });
  const response = NextResponse.redirect(url);
  response.cookies.set(FLOW_COOKIE, encodeFlow(flow), { ...sessionCookieOptions(FLOW_TTL_SECONDS), path: "/api/auth/google" });
  return response;
}
