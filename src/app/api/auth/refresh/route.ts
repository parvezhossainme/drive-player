import { NextResponse, type NextRequest } from "next/server";

import { publicUrl, sanitizeNextPath } from "@/lib/auth/config";
import {
  applySessionCookies,
  clearSessionCookies,
  isSessionExpired,
  readSession,
  refreshSession,
} from "@/lib/auth/session";


export async function GET(request: NextRequest) {
  const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
  const force = request.nextUrl.searchParams.get("force") === "1";
  const session = readSession(request.cookies);

  if (!session) {
    const response = NextResponse.redirect(publicUrl("/", request.url));
    clearSessionCookies(response);
    return response;
  }

  if (!force && !isSessionExpired(session)) {
    return NextResponse.redirect(publicUrl(next, request.url));
  }

  if (!session.refreshToken) {
    const response = NextResponse.redirect(publicUrl("/?auth_error=expired", request.url));
    clearSessionCookies(response);
    return response;
  }

  try {
    const refreshed = await refreshSession(session);
    const response = NextResponse.redirect(publicUrl(next, request.url));
    applySessionCookies(response, refreshed);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Google session refresh failed", error);
    const response = NextResponse.redirect(publicUrl("/?auth_error=expired", request.url));
    clearSessionCookies(response);
    return response;
  }
}
