import { describe, expect, it } from "vitest";

import { DriveError, getDriveErrorInfo, mapGoogleError } from "./errors";

describe("mapGoogleError", () => {
  it("maps quota errors to rate-limit", () => {
    expect(
      mapGoogleError(403, {
        error: { message: "The request cannot be completed", errors: [{ reason: "dailyLimitExceeded" }] },
      }).code,
    ).toBe("rate-limit");
    expect(mapGoogleError(429, null).code).toBe("rate-limit");
  });

  it("maps expired or rejected tokens to unauthorized", () => {
    expect(mapGoogleError(401, { error: { message: "Invalid Credentials" } }).code).toBe("unauthorized");
    expect(mapGoogleError(400, { error: { message: "Invalid grant", errors: [{ reason: "invalid_grant" }] } }).code).toBe(
      "unauthorized",
    );
  });

  it("maps not found and forbidden responses", () => {
    expect(mapGoogleError(404, { error: { message: "File not found", errors: [{ reason: "notFound" }] } }).code).toBe(
      "not-found",
    );
    expect(mapGoogleError(403, { error: { message: "Insufficient permissions" } }).code).toBe("forbidden");
  });

  it("falls back to unknown", () => {
    expect(mapGoogleError(500, null).code).toBe("unknown");
  });
});

describe("getDriveErrorInfo", () => {
  it("returns a friendly message for each known error", () => {
    expect(getDriveErrorInfo(new DriveError("not-found", "x")).title).toBe("Folder not found");
    expect(getDriveErrorInfo(new DriveError("rate-limit", "x")).title).toMatch(/rate-limiting/i);
    expect(getDriveErrorInfo(new DriveError("unauthorized", "x")).title).toMatch(/expired/i);
    expect(getDriveErrorInfo(new Error("unexpected")).code).toBe("unknown");
  });

  it("recovers the code when Next re-wraps an error in production", () => {
    const wrapped = Object.assign(new Error("An error occurred in the Server Components render."), {
      digest: "drive:not-found",
    });
    expect(getDriveErrorInfo(wrapped).title).toBe("Folder not found");
  });
});
