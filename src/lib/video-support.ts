// Chrome sometimes reports Matroska as playable, but Drive MKV files are
// unreliable in the player (codecs, seeking, and chunked mode). Treat these
// containers as unsupported so they are clearly marked and skipped.
const UNRELIABLE_CONTAINERS = /^video\/(?:x-matroska|x-msvideo|x-ms-wmv|x-flv|mp2t)$/i;

/** Pure check usable on the server and client. */
export function isKnownUnplayable(mimeType: string): boolean {
  return UNRELIABLE_CONTAINERS.test(mimeType);
}

/** Client-only helper: asks the browser whether it can play a Drive MIME type. */
export function canPlayVideo(mimeType: string): boolean {
  if (isKnownUnplayable(mimeType)) return false;
  if (typeof document === "undefined") return true;
  const video = document.createElement("video");
  return Boolean(video.canPlayType(mimeType));
}

export function videoFormatLabel(mimeType: string): string {
  const subtype = mimeType.split("/")[1] ?? mimeType;
  return subtype.replace(/^x-/, "").replace(/\+.*$/, "").toUpperCase();
}
