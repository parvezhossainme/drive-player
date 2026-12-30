import "server-only";

import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import { AUTH_COOKIE, cookieOptions, SESSION_MAX_AGE } from "./config";
import { refreshAccessToken, type GoogleTokenResponse } from "./google";
import type { SessionUser } from "./types";

export type { SessionUser };

export type Session = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
  user: SessionUser;
};

type CookieReader = {
  get(name: string): { value: string } | undefined;
};

function parseUser(raw: string | undefined): SessionUser | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as Partial<SessionUser>;
    if (typeof value.name !== "string") return null;
    return {
      name: value.name,
      email: typeof value.email === "string" ? value.email : "",
      picture: typeof value.picture === "string" ? value.picture : null,
    };
  } catch {
    return null;
  }
}

export function readSession(store: CookieReader): Session | null {
  const accessToken = store.get(AUTH_COOKIE.access)?.value;
  const expiresRaw = store.get(AUTH_COOKIE.expires)?.value;
  const user = parseUser(store.get(AUTH_COOKIE.user)?.value);
  const refreshToken = store.get(AUTH_COOKIE.refresh)?.value || null;

  if (!accessToken || !expiresRaw || !user) return null;

  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt)) return null;

  return { accessToken, refreshToken, expiresAt, user };
}

export function isSessionExpired(session: Session, skewMs = 60_000): boolean {
  return Date.now() >= session.expiresAt - skewMs;
}

export function sessionFromTokenResponse(
  tokens: GoogleTokenResponse,
  user: SessionUser,
  previousRefreshToken: string | null = null,
): Session {
  const expiresIn = Number(tokens.expires_in);
  return {
    accessToken: tokens.access_token || "",
    refreshToken: tokens.refresh_token || previousRefreshToken,
    expiresAt: Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000,
    user,
  };
}

export function applySessionCookies(response: NextResponse, session: Session): void {
  const options = cookieOptions(SESSION_MAX_AGE);
  response.cookies.set(AUTH_COOKIE.access, session.accessToken, options);
  response.cookies.set(AUTH_COOKIE.expires, String(session.expiresAt), options);
  response.cookies.set(AUTH_COOKIE.user, encodeURIComponent(JSON.stringify(session.user)), options);

  if (session.refreshToken) {
    response.cookies.set(AUTH_COOKIE.refresh, session.refreshToken, options);
  } else {
    response.cookies.delete(AUTH_COOKIE.refresh);
  }
}

export function clearSessionCookies(response: NextResponse): void {
  for (const name of [AUTH_COOKIE.access, AUTH_COOKIE.refresh, AUTH_COOKIE.expires, AUTH_COOKIE.user]) {
    response.cookies.delete(name);
  }
}

export function clearOAuthCookies(response: NextResponse): void {
  for (const name of [AUTH_COOKIE.state, AUTH_COOKIE.verifier, AUTH_COOKIE.next]) {
    response.cookies.set(name, "", { ...cookieOptions(0), path: "/api/auth" });
  }
}

export async function refreshSession(session: Session): Promise<Session> {
  if (!session.refreshToken) throw new Error("No refresh token available");
  const tokens = await refreshAccessToken(session.refreshToken);
  return sessionFromTokenResponse(tokens, session.user, session.refreshToken);
}

export async function getPageSession(): Promise<Session | null> {
  return readSession(await cookies());
}
