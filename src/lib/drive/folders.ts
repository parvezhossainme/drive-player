import "server-only";

import { DriveError, mapGoogleError } from "./errors";
import { getDriveApiBase } from "./config";
import { FOLDER_MIME, mapChildren, type RawDriveFile } from "./mapping";
import type { Breadcrumb, FolderView } from "./types";
import { isDriveId } from "./urls";

const MAX_PAGES = 10;
const MAX_PATH_DEPTH = 12;

type RawFileList = {
  files?: RawDriveFile[];
  nextPageToken?: string;
};

async function driveJson<T>(url: string, accessToken: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch (error) {
    throw new DriveError("unknown", "Could not reach Google Drive", { cause: error });
  }

  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Google occasionally returns HTML (sign-in, quota, or traffic pages).
    }
    throw mapGoogleError(response.status, body);
  }

  return (await response.json()) as T;
}

async function getFolderMeta(id: string, accessToken: string): Promise<Breadcrumb> {
  const url = new URL(`${getDriveApiBase()}/files/${encodeURIComponent(id)}`);
  url.searchParams.set("fields", "id,name,mimeType,trashed");
  url.searchParams.set("supportsAllDrives", "true");

  const data = await driveJson<RawDriveFile & { trashed?: boolean }>(url.toString(), accessToken);

  if (!data.id || data.trashed || data.mimeType !== FOLDER_MIME) {
    throw new DriveError("not-a-folder", `Drive item ${id} is not a folder`);
  }

  return { id: data.id, name: data.name || "Untitled folder" };
}

async function listChildren(folderId: string, accessToken: string): Promise<RawDriveFile[]> {
  const files: RawDriveFile[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const url = new URL(`${getDriveApiBase()}/files`);
    url.searchParams.set(
      "q",
      `'${folderId}' in parents and trashed = false and (mimeType contains 'video/' or mimeType = '${FOLDER_MIME}')`,
    );
    url.searchParams.set(
      "fields",
      "nextPageToken, files(id,name,mimeType,size,modifiedTime,videoMediaMetadata(durationMillis,width,height))",
    );
    url.searchParams.set("pageSize", "1000");
    url.searchParams.set("orderBy", "folder,name");
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const data = await driveJson<RawFileList>(url.toString(), accessToken);
    files.push(...(data.files ?? []));
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return files;
}

export async function getFolderContents(path: string[], accessToken: string): Promise<FolderView> {
  if (path.length === 0 || path.length > MAX_PATH_DEPTH || !path.every(isDriveId)) {
    throw new DriveError("not-found", "Invalid folder path");
  }

  const currentId = path[path.length - 1];

  const [breadcrumbs, children] = await Promise.all([
    Promise.all(path.map((id) => getFolderMeta(id, accessToken))),
    listChildren(currentId, accessToken),
  ]);

  const { folders, videos } = mapChildren(children);
  const current = breadcrumbs[breadcrumbs.length - 1];

  return {
    folder: { id: current.id, name: current.name },
    breadcrumbs,
    folders,
    videos,
  };
}
