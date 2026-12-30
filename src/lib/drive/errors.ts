export type DriveErrorCode =
  | "config"
  | "unauthorized"
  | "not-found"
  | "forbidden"
  | "rate-limit"
  | "not-a-folder"
  | "unknown";

export class DriveError extends Error {
  readonly code: DriveErrorCode;
  readonly status?: number;
  readonly digest: string;

  constructor(code: DriveErrorCode, message: string, options?: { status?: number; cause?: unknown }) {
    // The code is repeated in the message and digest because Next's cache
    // boundary can re-wrap thrown errors and drop the class/prototype.
    super(`[drive:${code}] ${message}`, { cause: options?.cause });
    this.name = "DriveError";
    this.code = code;
    this.status = options?.status;
    this.digest = `drive:${code}`;
  }
}

export type DriveErrorInfo = {
  code: DriveErrorCode;
  title: string;
  message: string;
  hint?: string;
};

type GoogleErrorBody = {
  error?: {
    message?: string;
    status?: string;
    errors?: Array<{ reason?: string }>;
  };
};

function googleErrorDetails(body: unknown): { message: string; reason: string; status: string } {
  const error = (body as GoogleErrorBody | null)?.error;
  return {
    message: error?.message ?? "",
    reason: error?.errors?.[0]?.reason ?? "",
    status: error?.status ?? "",
  };
}

export function mapGoogleError(status: number, body: unknown): DriveError {
  const { message, reason, status: googleStatus } = googleErrorDetails(body);
  const haystack = `${reason} ${googleStatus} ${message}`.toLowerCase();

  if (status === 401 || /invalid_token|unauthorized|invalid_grant/.test(haystack)) {
    return new DriveError("unauthorized", `Google rejected the access token (${status})`, { status });
  }

  if (
    status === 429 ||
    /ratelimitexceeded|userratelimitexceeded|quotaexceeded|dailylimitexceeded|rate limit|quota/.test(haystack)
  ) {
    return new DriveError("rate-limit", `Google Drive rate limit (${status})`, { status });
  }

  if (status === 404 || /notfound|file not found/.test(haystack)) {
    return new DriveError("not-found", `Drive item not found (${status})`, { status });
  }

  if (status === 403) {
    return new DriveError("forbidden", `Google Drive denied access (${status})`, { status });
  }

  return new DriveError("unknown", `Google Drive request failed (${status})`, { status });
}

const KNOWN_CODES = new Set<DriveErrorCode>([
  "config",
  "unauthorized",
  "not-found",
  "forbidden",
  "rate-limit",
  "not-a-folder",
  "unknown",
]);

function codeFromError(error: unknown): DriveErrorCode | null {
  if (error instanceof DriveError) return error.code;

  const digest =
    typeof error === "object" && error !== null && "digest" in error ? String(error.digest ?? "") : "";
  const digestMatch = digest.match(/^drive:([a-z-]+)$/);
  if (digestMatch && KNOWN_CODES.has(digestMatch[1] as DriveErrorCode)) {
    return digestMatch[1] as DriveErrorCode;
  }

  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const messageMatch = message.match(/\[drive:([a-z-]+)\]/);
  if (messageMatch && KNOWN_CODES.has(messageMatch[1] as DriveErrorCode)) {
    return messageMatch[1] as DriveErrorCode;
  }
  return null;
}

export function getDriveErrorInfo(error: unknown): DriveErrorInfo {
  const code = codeFromError(error) ?? "unknown";

  switch (code) {
    case "config":
      return {
        code,
        title: "Google sign-in is not configured",
        message: "The site cannot start Google sign-in right now.",
        hint: "Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI to the environment.",
      };
    case "unauthorized":
      return {
        code,
        title: "Google sign-in expired",
        message: "Your Google session is no longer valid. Sign in again to continue.",
        hint: "If this keeps happening, sign out and sign in again from the header.",
      };
    case "not-found":
      return {
        code,
        title: "Folder not found",
        message: "This folder does not exist, or the signed-in Google account cannot open it.",
        hint: "Check that you are signed in with an account that has access to the folder, or ask the owner to share it with you.",
      };
    case "forbidden":
      return {
        code,
        title: "Google Drive denied access",
        message: "Your Google account does not have permission to open this folder.",
        hint: "Ask the folder owner to share it with your Google account, or sign out and use another account.",
      };
    case "rate-limit":
      return {
        code,
        title: "Google Drive is rate-limiting requests",
        message: "Too many requests reached Google Drive. Wait a minute and try again.",
      };
    case "not-a-folder":
      return {
        code,
        title: "That link is not a folder",
        message: "The link points to a file or another Drive item, not a folder.",
        hint: "Open the folder in Drive and copy its URL instead.",
      };
    default:
      return {
        code,
        title: "Could not load this folder",
        message: "Something went wrong while talking to Google Drive. Try again in a moment.",
      };
  }
}
