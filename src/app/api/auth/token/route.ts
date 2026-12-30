import { NextResponse, type NextRequest } from "next/server";

import {
  applySessionCookies,
  clearSessionCookies,
  isSessionExpired,
  readSession,
  refreshSession,
  type Session,
} from "@/lib/auth/session";


function noStore<T>(body: T, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", Pragma: "no-cache" },
  });
}

export async function GET(request: NextRequest) {
  const session = readSession(request.cookies);
  if (!session) return noStore({ error: "Not signed in" }, 401);

  const force = request.nextUrl.searchParams.get("force") === "1";
  let current: Session = session;
  let refreshed = false;

  if (force || isSessionExpired(session)) {
    if (!session.refreshToken) return noStore({ error: "Session expired" }, 401);
    try {
      current = await refreshSession(session);
      refreshed = true;
    } catch {
      const response = noStore({ error: "Session expired" }, 401);
      clearSessionCookies(response);
      return response;
    }
  }

  const response = noStore({ accessToken: current.accessToken, expiresAt: current.expiresAt });
  if (refreshed) applySessionCookies(response, current);
  return response;
}
