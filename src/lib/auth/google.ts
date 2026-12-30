import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { getGoogleOAuthConfig, type GoogleOAuthConfig } from "./config";

export type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  id_token?: string;
  scope?: string;
  token_type?: string;
};

export type GoogleUserInfo = {
  name: string;
  email: string;
  picture: string | null;
};

export class GoogleOAuthError extends Error {
  readonly code: string;

  constructor(message: string, code = "oauth_error") {
    super(message);
    this.name = "GoogleOAuthError";
    this.code = code;
  }
}

function base64Url(input: Buffer): string {
  return input.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function createState(): string {
  return base64Url(randomBytes(32));
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = base64Url(randomBytes(64));
  const challenge = base64Url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function buildAuthorizationUrl(config: GoogleOAuthConfig, params: {
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(config.authorizeUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", config.scopes);
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", "select_account consent");
  return url.toString();
}

async function tokenRequest(config: GoogleOAuthConfig, body: Record<string, string>): Promise<GoogleTokenResponse> {
  let response: Response;
  try {
    response = await fetch(config.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams(body).toString(),
      cache: "no-store",
    });
  } catch {
    throw new GoogleOAuthError("Could not reach Google's token endpoint", "network_error");
  }

  let data: GoogleTokenResponse & { error?: string; error_description?: string };
  try {
    data = await response.json();
  } catch {
    throw new GoogleOAuthError("Google returned an invalid token response", "invalid_response");
  }

  if (!response.ok || !data.access_token) {
    const code = data.error || "token_exchange_failed";
    throw new GoogleOAuthError(data.error_description || `Google token request failed (${response.status})`, code);
  }

  return data;
}

export async function exchangeCode(code: string, codeVerifier: string): Promise<GoogleTokenResponse> {
  const config = getGoogleOAuthConfig();
  return tokenRequest(config, {
    grant_type: "authorization_code",
    code,
    redirect_uri: config.redirectUri,
    code_verifier: codeVerifier,
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });
}

export async function refreshAccessToken(refreshToken: string): Promise<GoogleTokenResponse> {
  const config = getGoogleOAuthConfig();
  return tokenRequest(config, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });
}

function userFromIdToken(idToken: string | undefined): GoogleUserInfo | null {
  if (!idToken) return null;
  try {
    const payload = idToken.split(".")[1];
    if (!payload) return null;
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      name?: string;
      email?: string;
      picture?: string;
    };
    if (!decoded.email && !decoded.name) return null;
    return {
      name: decoded.name || decoded.email || "Google user",
      email: decoded.email || "",
      picture: decoded.picture || null,
    };
  } catch {
    return null;
  }
}

export async function fetchUserInfo(accessToken: string, idToken?: string): Promise<GoogleUserInfo> {
  const config = getGoogleOAuthConfig();
  try {
    const response = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (response.ok) {
      const data = (await response.json()) as { name?: string; email?: string; picture?: string };
      if (data.email || data.name) {
        return {
          name: data.name || data.email || "Google user",
          email: data.email || "",
          picture: data.picture || null,
        };
      }
    }
  } catch {
    // Fall back to the ID token below.
  }

  const fromToken = userFromIdToken(idToken);
  if (fromToken) return fromToken;

  return { name: "Google user", email: "", picture: null };
}
