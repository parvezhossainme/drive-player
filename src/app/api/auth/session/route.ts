import { NextResponse, type NextRequest } from "next/server";

import { isGoogleAuthConfigured } from "@/lib/auth/config";
import {
  applySessionCookies,
  clearSessionCookies,
  isSessionExpired,
  readSession,
  refreshSession,
  type Session,
} from "@/lib/auth/session";


function noStore(body: unknown): NextResponse {
  return NextResponse.json(body, {
    headers: { "Cache-Control": "no-store", Pragma: "no-cache" },
  });
}

export async function GET(request: NextRequest) {
  const configured = isGoogleAuthConfigured();
  const session = readSession(request.cookies);
  if (!session) return noStore({ user: null, configured });

  let current: Session = session;
  let refreshed = false;

  if (isSessionExpired(session)) {
    if (!session.refreshToken) {
      const response = noStore({ user: null, configured });
      clearSessionCookies(response);
      return response;
    }
    try {
      current = await refreshSession(session);
      refreshed = true;
    } catch {
      const response = noStore({ user: null, configured });
      clearSessionCookies(response);
      return response;
    }
  }

  const response = noStore({ user: current.user, configured });
  if (refreshed) applySessionCookies(response, current);
  return response;
}
