export type DriveFolder = {
  id: string;
  name: string;
};

export type DriveVideo = {
  id: string;
  name: string;
  mimeType: string;
  size: number | null;
  durationMs: number | null;
  width: number | null;
  height: number | null;
  modifiedTime: string | null;
  thumbnailUrl: string;
};

export type Breadcrumb = {
  id: string;
  name: string;
};

export type FolderView = {
  folder: DriveFolder;
  breadcrumbs: Breadcrumb[];
  folders: DriveFolder[];
  videos: DriveVideo[];
};
