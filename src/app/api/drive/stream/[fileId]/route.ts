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

const PASSTHROUGH_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "last-modified",
  "etag",
];

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { fileId } = await params;
  if (!isDriveId(fileId)) {
    return new Response("Invalid file ID", { status: 400 });
  }

  const session = readSession(request.cookies);
  if (!session) {
    return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  let current: Session = session;
  let refreshed = false;

  if (isSessionExpired(session)) {
    if (!session.refreshToken) {
      return new Response("Session expired", { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    try {
      current = await refreshSession(session);
      refreshed = true;
    } catch {
      const response = new NextResponse("Session expired", { status: 401 });
      clearSessionCookies(response);
      return response;
    }
  }

  const url = new URL(`${getDriveApiBase()}/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set("alt", "media");
  url.searchParams.set("supportsAllDrives", "true");

  const range = request.headers.get("range");
  const fetchMedia = (token: string) => {
    const headers = new Headers({ Authorization: `Bearer ${token}` });
    if (range) headers.set("Range", range);
    return fetch(url, { headers, cache: "no-store" });
  };

  let upstream: Response;
  try {
    upstream = await fetchMedia(current.accessToken);

    // A token can be revoked before its expiry. Refresh once and retry.
    if (upstream.status === 401 && !refreshed && session.refreshToken) {
      try {
        current = await refreshSession(session);
        refreshed = true;
        upstream = await fetchMedia(current.accessToken);
      } catch {
        const response = new NextResponse("Session expired", { status: 401 });
        clearSessionCookies(response);
        return response;
      }
    }
  } catch {
    return new Response("Could not reach Google Drive", { status: 502 });
  }

  const responseHeaders = new Headers();
  for (const name of PASSTHROUGH_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  responseHeaders.set("Cache-Control", "private, no-store");

  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });

  if (refreshed) applySessionCookies(response, current);
  if (upstream.status === 401) clearSessionCookies(response);
  return response;
}
