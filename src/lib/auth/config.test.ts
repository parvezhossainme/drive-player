import { afterEach, describe, expect, it, vi } from "vitest";

import { getGoogleOAuthConfig, getPublicOrigin, isGoogleAuthConfigured, publicUrl, sanitizeNextPath } from "./config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sanitizeNextPath", () => {
  it("allows same-origin app paths", () => {
    expect(sanitizeNextPath("/folders/abc?v=1")).toBe("/folders/abc?v=1");
    expect(sanitizeNextPath("/")).toBe("/");
  });

  it("rejects external, protocol-relative, and auth routes", () => {
    expect(sanitizeNextPath("https://evil.example")).toBe("/");
    expect(sanitizeNextPath("//evil.example")).toBe("/");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/");
    expect(sanitizeNextPath("/api/auth/login")).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");
  });
});

describe("public auth URLs", () => {
  it("uses the configured OAuth origin instead of an internal request origin", () => {
    vi.stubEnv("GOOGLE_REDIRECT_URI", "https://watch.phme.dev/api/auth/callback");
    expect(getPublicOrigin("http://localhost:3000/api/auth/callback")).toBe("https://watch.phme.dev");
    expect(publicUrl("/folders/root", "http://localhost:3000/api/auth/callback").toString()).toBe(
      "https://watch.phme.dev/folders/root",
    );
  });

  it("falls back to the request origin without a valid redirect URI", () => {
    vi.stubEnv("GOOGLE_REDIRECT_URI", "");
    expect(getPublicOrigin("http://localhost:3000/api/auth/callback")).toBe("http://localhost:3000");
  });
});

describe("Google OAuth config", () => {
  it("is not configured without credentials", () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    vi.stubEnv("GOOGLE_REDIRECT_URI", "");
    expect(isGoogleAuthConfigured()).toBe(false);
    expect(() => getGoogleOAuthConfig()).toThrow(/not configured/i);
  });

  it("reads credentials and supports endpoint overrides", () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
    vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost:3000/api/auth/callback");
    vi.stubEnv("GOOGLE_OAUTH_TOKEN_URL", "http://127.0.0.1:9099/oauth2/token");

    expect(isGoogleAuthConfigured()).toBe(true);
    expect(getGoogleOAuthConfig()).toMatchObject({
      clientId: "client-id",
      clientSecret: "client-secret",
      redirectUri: "http://localhost:3000/api/auth/callback",
      tokenUrl: "http://127.0.0.1:9099/oauth2/token",
      authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    });
  });
});
