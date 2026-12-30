const DRIVE_ID = /^[A-Za-z0-9_-]{10,}$/;
const DRIVE_HOSTS = new Set(["drive.google.com", "drive.usercontent.google.com"]);

export type DriveLinkKind = "folder" | "file" | "id";

export type DriveLink = {
  kind: DriveLinkKind;
  id: string;
  resourceKey: string | null;
};

export type DriveLinkParse =
  | { ok: true; link: DriveLink }
  | { ok: false; reason: "empty" | "not-drive" | "no-id" };

export type FolderInput =
  | { ok: true; id: string }
  | { ok: false; message: string };

export function isDriveId(value: string): boolean {
  return value === "root" || DRIVE_ID.test(value);
}

/**
 * Accepts the common Google Drive share formats and returns the file/folder id.
 * `/open?id=` and `/uc?id=` links do not say whether the id is a file or folder,
 * so they come back as `id` and the caller decides how to treat them.
 */
export function parseDriveLink(input: string): DriveLinkParse {
  const raw = input.trim();
  if (!raw) return { ok: false, reason: "empty" };

  if (isDriveId(raw)) {
    return { ok: true, link: { kind: "id", id: raw, resourceKey: null } };
  }

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { ok: false, reason: "not-drive" };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!DRIVE_HOSTS.has(host)) return { ok: false, reason: "not-drive" };

  const idParam = url.searchParams.get("id")?.trim() ?? "";
  const resourceKey = url.searchParams.get("resourcekey") ?? url.searchParams.get("resourceKey") ?? null;
  const path = url.pathname.replace(/\/+$/, "");

  const folderMatch = path.match(/^\/drive\/(?:u\/\d+\/)?folders\/([^/]+)$/i);
  if (folderMatch) {
    return {
      ok: true,
      link: { kind: "folder", id: decodeURIComponent(folderMatch[1]), resourceKey },
    };
  }

  const fileMatch = path.match(/^\/(?:file\/d|a\/[^/]+\/file\/d)\/([^/]+)(?:\/(?:view|preview|edit))?$/i);
  if (fileMatch) {
    return {
      ok: true,
      link: { kind: "file", id: decodeURIComponent(fileMatch[1]), resourceKey },
    };
  }

  if (host === "drive.usercontent.google.com" || /^\/(?:uc|open|download)$/i.test(path)) {
    if (isDriveId(idParam)) {
      return { ok: true, link: { kind: "id", id: idParam, resourceKey } };
    }
    return { ok: false, reason: "no-id" };
  }

  if (/^\/folderview$/i.test(path)) {
    if (isDriveId(idParam)) {
      return { ok: true, link: { kind: "folder", id: idParam, resourceKey } };
    }
    return { ok: false, reason: "no-id" };
  }

  return { ok: false, reason: "no-id" };
}

/** Validates a pasted folder link and explains the common mistakes. */
export function parseFolderInput(input: string): FolderInput {
  const parsed = parseDriveLink(input);

  if (!parsed.ok) {
    if (parsed.reason === "empty") return { ok: false, message: "Paste a Google Drive folder link first." };
    if (parsed.reason === "not-drive") {
      return { ok: false, message: "That does not look like a Google Drive link." };
    }
    return {
      ok: false,
      message: "Could not find a folder ID in that link. Open the folder in Drive and copy its URL.",
    };
  }

  if (parsed.link.kind === "file") {
    return {
      ok: false,
      message: "That is a video link. Paste the link for the folder that contains it instead.",
    };
  }

  if (parsed.link.resourceKey) {
    return {
      ok: false,
      message:
        "This link has a resource key, which the video player cannot use. In Drive, open Share > Security update and remove it, or use a link without resourcekey.",
    };
  }

  return { ok: true, id: parsed.link.id };
}

export function folderHref(path: string[]): string {
  return `/folders/${path.map(encodeURIComponent).join("/")}`;
}
