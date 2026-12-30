export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/drive.readonly",
].join(" ");

export const AUTH_COOKIE = {
  access: "dp_access",
  refresh: "dp_refresh",
  expires: "dp_expires",
  user: "dp_user",
  state: "dp_oauth_state",
  verifier: "dp_oauth_verifier",
  next: "dp_oauth_next",
} as const;

export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
export const OAUTH_COOKIE_MAX_AGE = 60 * 10;

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scopes: string;
};

function env(name: string): string {
  return process.env[name]?.trim() || "";
}

export function isGoogleAuthConfigured(): boolean {
  return Boolean(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET") && env("GOOGLE_REDIRECT_URI"));
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig {
  const clientId = env("GOOGLE_CLIENT_ID");
  const clientSecret = env("GOOGLE_CLIENT_SECRET");
  const redirectUri = env("GOOGLE_REDIRECT_URI");

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Google OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI.",
    );
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    authorizeUrl: env("GOOGLE_OAUTH_AUTHORIZE_URL") || "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: env("GOOGLE_OAUTH_TOKEN_URL") || "https://oauth2.googleapis.com/token",
    userInfoUrl: env("GOOGLE_USERINFO_URL") || "https://www.googleapis.com/oauth2/v3/userinfo",
    scopes: env("GOOGLE_OAUTH_SCOPES") || GOOGLE_SCOPES,
  };
}

export function cookieOptions(maxAge: number) {
  // Local production runs over http://localhost; deployed OAuth uses https.
  const secure = process.env.NODE_ENV === "production" && (process.env.GOOGLE_REDIRECT_URI || "").startsWith("https://");
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/**
 * Public origin for auth redirects. The OAuth redirect URI is the source of
 * truth so links stay on the custom domain even when Next runs behind a proxy
 * (or `next start` reports an internal hostname).
 */
export function getPublicOrigin(requestUrl: string): string {
  const redirectUri = env("GOOGLE_REDIRECT_URI");
  if (redirectUri) {
    try {
      return new URL(redirectUri).origin;
    } catch {
      // Fall through to the request URL if the env value is malformed.
    }
  }
  try {
    return new URL(requestUrl).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export function publicUrl(path: string, requestUrl: string): URL {
  return new URL(path, getPublicOrigin(requestUrl));
}

/** Only allow same-origin relative paths as post-login destinations. */
export function sanitizeNextPath(value: string | null | undefined): string {
  if (!value || value.length > 2048) return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  if (/[\u0000-\u001f]/.test(value)) return "/";
  if (value.startsWith("/api/auth/")) return "/";
  return value;
}
