/* Drive Player service worker: adds the signed-in user's access token to
 * same-origin video stream requests and streams bytes directly from Google.
 * Tokens are fetched from the app's token endpoint and kept in memory only.
 */

const STREAM_PREFIX = "/api/drive/stream/";
const TOKEN_ENDPOINT = "/api/auth/token";
const CONFIG_ENDPOINT = "/api/drive/config";

let tokenCache = { token: null, expiresAt: 0, fetchedAt: 0 };
let driveApiBase = null;
const sizeCache = new Map();

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_TOKEN") {
    tokenCache = { token: null, expiresAt: 0, fetchedAt: 0 };
    sizeCache.clear();
  }
});

async function getDriveApiBase() {
  if (driveApiBase) return driveApiBase;
  const response = await fetch(CONFIG_ENDPOINT, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error("Could not read Drive configuration");
  const data = await response.json();
  driveApiBase = String(data.driveApiBase || "https://www.googleapis.com/drive/v3").replace(/\/+$/, "");
  return driveApiBase;
}

async function getAccessToken(force = false) {
  const now = Date.now();
  if (
    !force &&
    tokenCache.token &&
    now < tokenCache.expiresAt - 30_000 &&
    now - tokenCache.fetchedAt < 5 * 60_000
  ) {
    return tokenCache.token;
  }

  try {
    const endpoint = force ? `${TOKEN_ENDPOINT}?force=1` : TOKEN_ENDPOINT;
    const response = await fetch(endpoint, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) {
      tokenCache = { token: null, expiresAt: 0, fetchedAt: 0 };
      return null;
    }

    const data = await response.json();
    if (!data.accessToken) {
      tokenCache = { token: null, expiresAt: 0, fetchedAt: 0 };
      return null;
    }

    tokenCache = {
      token: data.accessToken,
      expiresAt: Number(data.expiresAt) || 0,
      fetchedAt: Date.now(),
    };
    return tokenCache.token;
  } catch {
    return null;
  }
}

async function getFileSize(fileId) {
  if (sizeCache.has(fileId)) return sizeCache.get(fileId);

  try {
    const response = await fetch(`/api/drive/files/${encodeURIComponent(fileId)}?fields=size`, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = await response.json();
    const size = data.size ? Number(data.size) : null;
    if (Number.isFinite(size) && size > 0) {
      sizeCache.set(fileId, size);
      return size;
    }
  } catch {
    // Size is optional; the player can still ask the metadata endpoint.
  }

  return null;
}

async function fetchFromDrive(fileId, request, token) {
  const base = await getDriveApiBase();
  const target = `${base}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  const range = request.headers.get("range");
  if (range) headers.set("Range", range);

  return fetch(target, {
    headers,
    mode: "cors",
    credentials: "omit",
    cache: "no-store",
  });
}

async function handleStream(request, url) {
  let fileId;
  try {
    fileId = decodeURIComponent(url.pathname.slice(STREAM_PREFIX.length));
  } catch {
    return new Response("Invalid file ID", { status: 400 });
  }
  if (!fileId || fileId.includes("/")) {
    return new Response("Invalid file ID", { status: 400 });
  }

  let token = await getAccessToken();
  if (!token) {
    return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  let upstream;
  try {
    upstream = await fetchFromDrive(fileId, request, token);
    if (upstream.status === 401) {
      token = await getAccessToken(true);
      if (!token) return new Response("Sign in required", { status: 401 });
      upstream = await fetchFromDrive(fileId, request, token);
    }
  } catch {
    return new Response("Could not reach Google Drive", { status: 502 });
  }

  const headers = new Headers();
  for (const name of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "last-modified",
    "etag",
  ]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Cache-Control", "private, no-store");

  // Google Drive's CORS response does not always expose Content-Range.
  // Reconstruct it from the requested range, Content-Length, and file size.
  const rangeHeader = request.headers.get("range");
  if (upstream.status === 206 && rangeHeader && !headers.has("content-range")) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = Number(match[1]);
      const length = Number(headers.get("content-length"));
      const total = await getFileSize(fileId);
      let end = null;
      if (match[2]) end = Number(match[2]);
      else if (Number.isFinite(length) && length > 0) end = start + length - 1;
      else if (total) end = total - 1;

      if (end !== null) {
        headers.set("content-range", `bytes ${start}-${end}/${total || "*"}`);
        if (!headers.has("content-length")) headers.set("content-length", String(end - start + 1));
      }
    }
  }

  return new Response(upstream.body, { status: upstream.status, headers });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(STREAM_PREFIX)) return;

  event.respondWith(handleStream(request, url));
});
