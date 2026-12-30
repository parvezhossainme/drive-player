import { NextResponse, type NextRequest } from "next/server";

import {
  AUTH_COOKIE,
  cookieOptions,
  getGoogleOAuthConfig,
  OAUTH_COOKIE_MAX_AGE,
  publicUrl,
  sanitizeNextPath,
} from "@/lib/auth/config";
import { buildAuthorizationUrl, createPkcePair, createState } from "@/lib/auth/google";


export async function GET(request: NextRequest) {
  const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"));

  let config;
  try {
    config = getGoogleOAuthConfig();
  } catch {
    return NextResponse.redirect(publicUrl("/?auth_error=config", request.url));
  }

  const state = createState();
  const { verifier, challenge } = createPkcePair();
  const authorizeUrl = buildAuthorizationUrl(config, { state, codeChallenge: challenge });

  const response = NextResponse.redirect(authorizeUrl);
  const options = { ...cookieOptions(OAUTH_COOKIE_MAX_AGE), path: "/api/auth" };
  response.cookies.set(AUTH_COOKIE.state, state, options);
  response.cookies.set(AUTH_COOKIE.verifier, verifier, options);
  response.cookies.set(AUTH_COOKIE.next, encodeURIComponent(next), options);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
