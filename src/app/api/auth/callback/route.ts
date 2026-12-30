import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE, getGoogleOAuthConfig, publicUrl, sanitizeNextPath } from "@/lib/auth/config";
import { exchangeCode, fetchUserInfo, safeEqual } from "@/lib/auth/google";
import { applySessionCookies, clearOAuthCookies, sessionFromTokenResponse } from "@/lib/auth/session";


function errorRedirect(request: NextRequest, code: string): NextResponse {
  const response = NextResponse.redirect(publicUrl(`/?auth_error=${encodeURIComponent(code)}`, request.url));
  clearOAuthCookies(response);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const error = params.get("error");
  if (error) {
    return errorRedirect(request, error === "access_denied" ? "access_denied" : "oauth");
  }

  const code = params.get("code") || "";
  const state = params.get("state") || "";
  const cookieState = request.cookies.get(AUTH_COOKIE.state)?.value || "";
  const verifier = request.cookies.get(AUTH_COOKIE.verifier)?.value || "";
  const nextRaw = request.cookies.get(AUTH_COOKIE.next)?.value || "";
  let next = "/";
  try {
    next = sanitizeNextPath(nextRaw ? decodeURIComponent(nextRaw) : null);
  } catch {
    next = "/";
  }

  if (!code || !state || !cookieState || !verifier || !safeEqual(state, cookieState)) {
    return errorRedirect(request, "state");
  }

  try {
    getGoogleOAuthConfig();
    const tokens = await exchangeCode(code, verifier);
    const user = await fetchUserInfo(tokens.access_token || "", tokens.id_token);
    const session = sessionFromTokenResponse(tokens, user);

    const response = NextResponse.redirect(publicUrl(next, request.url));
    applySessionCookies(response, session);
    clearOAuthCookies(response);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Google OAuth callback failed", error);
    return errorRedirect(request, "oauth");
  }
}
