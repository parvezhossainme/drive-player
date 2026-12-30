export type GoogleDriveStreamStats = {
  mode: "starting" | "chunked" | "progressive";
  requests: number;
  bytes: number;
  size: number;
  reason?: string;
};

export type PlyrElements = {
  container: HTMLElement;
};

export type PlyrSource = {
  type: "video" | "audio";
  title?: string;
  sources: Array<{ src: string; type?: string }>;
};

export default class Plyr {
  constructor(target: HTMLElement | string, options?: Record<string, unknown>);
  source: PlyrSource;
  media: HTMLVideoElement;
  elements: PlyrElements;
  googleDriveStream?: { stats: GoogleDriveStreamStats; url?: string };
  on(event: string, callback: (...args: unknown[]) => void): void;
  play(): Promise<void> | void;
  destroy(): void;
}
