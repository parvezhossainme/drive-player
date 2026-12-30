import { NextResponse, type NextRequest } from "next/server";

import {
  applySessionCookies,
  clearSessionCookies,
  isSessionExpired,
  readSession,
  refreshSession,
  type Session,
} from "@/lib/auth/session";
import { getDriveApiBase } from "@/lib/drive/config";
import { isDriveId } from "@/lib/drive/urls";


type RouteContext = {
  params: Promise<{ fileId: string }>;
};

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { fileId } = await params;
  if (!isDriveId(fileId)) {
    return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
  }

  const session = readSession(request.cookies);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  let current: Session = session;
  let refreshed = false;

  if (isSessionExpired(session)) {
    if (!session.refreshToken) {
      const response = NextResponse.json({ error: "Session expired" }, { status: 401 });
      clearSessionCookies(response);
      return response;
    }
    try {
      current = await refreshSession(session);
      refreshed = true;
    } catch {
      const response = NextResponse.json({ error: "Session expired" }, { status: 401 });
      clearSessionCookies(response);
      return response;
    }
  }

  const url = new URL(`${getDriveApiBase()}/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set("fields", "size");
  url.searchParams.set("supportsAllDrives", "true");

  const fetchMetadata = (token: string) =>
    fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });

  let upstream = await fetchMetadata(current.accessToken);

  // A token can be revoked before its expiry. Refresh once and retry.
  if (upstream.status === 401 && !refreshed && session.refreshToken) {
    try {
      current = await refreshSession(session);
      refreshed = true;
      upstream = await fetchMetadata(current.accessToken);
    } catch {
      const response = NextResponse.json({ error: "Session expired" }, { status: 401 });
      clearSessionCookies(response);
      return response;
    }
  }

  if (!upstream.ok) {
    const response = NextResponse.json(
      { error: upstream.status === 404 ? "File not found" : "Drive request failed" },
      { status: upstream.status, headers: { "Cache-Control": "no-store" } },
    );
    if (refreshed) applySessionCookies(response, current);
    if (upstream.status === 401) clearSessionCookies(response);
    return response;
  }

  const data = (await upstream.json()) as { size?: string };
  const response = NextResponse.json(
    { size: data.size ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (refreshed) applySessionCookies(response, current);
  return response;
}
