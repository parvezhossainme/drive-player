import type { DriveFolder, DriveVideo } from "./types";

export const FOLDER_MIME = "application/vnd.google-apps.folder";

export type RawDriveFile = {
  id?: string;
  name?: string;
  mimeType?: string;
  size?: string;
  modifiedTime?: string;
  videoMediaMetadata?: {
    durationMillis?: string;
    width?: number;
    height?: number;
  };
};

function toVideo(file: RawDriveFile): DriveVideo | null {
  if (!file.id || !file.name) return null;

  const meta = file.videoMediaMetadata;
  const size = file.size ? Number(file.size) : NaN;
  const duration = meta?.durationMillis ? Number(meta.durationMillis) : NaN;

  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType || "video/mp4",
    size: Number.isFinite(size) ? size : null,
    durationMs: Number.isFinite(duration) ? duration : null,
    width: typeof meta?.width === "number" ? meta.width : null,
    height: typeof meta?.height === "number" ? meta.height : null,
    modifiedTime: file.modifiedTime || null,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${encodeURIComponent(file.id)}&sz=w480`,
  };
}

export function byName<T extends { name: string }>(a: T, b: T): number {
  return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
}

export function mapChildren(files: RawDriveFile[]): { folders: DriveFolder[]; videos: DriveVideo[] } {
  const folders: DriveFolder[] = [];
  const videos: DriveVideo[] = [];

  for (const file of files) {
    if (!file.id || !file.name) continue;
    if (file.mimeType === FOLDER_MIME) {
      folders.push({ id: file.id, name: file.name });
    } else if (file.mimeType?.startsWith("video/")) {
      const video = toVideo(file);
      if (video) videos.push(video);
    }
  }

  folders.sort(byName);
  videos.sort(byName);

  return { folders, videos };
}
