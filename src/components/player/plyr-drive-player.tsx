"use client";

import { useEffect, useRef, useState } from "react";

import type { DriveVideo } from "@/lib/drive/types";
import { formatStreamMode } from "@/lib/format";

import type Plyr from "@/vendor/plyr/plyr.mjs";

type StreamStatus = {
  mode: string;
  detail: string;
  tone: "idle" | "ok" | "warn";
};

type Props = {
  video: DriveVideo;
  autoplay: boolean;
  onEnded: () => void;
};

const MEDIA_ERRORS: Record<number, string> = {
  1: "Playback was interrupted.",
  2: "The video stream was interrupted by a network error.",
  3: "This video could not be decoded. It may use a codec this browser does not support.",
  4: "This video could not be played. Check that the signed-in account can access the file and that it is an MP4 (H.264/AAC) or WebM.",
};

function megabytes(bytes: number): string {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function errorFromMedia(media: HTMLVideoElement | null): string {
  const code = media?.error?.code;
  return (code && MEDIA_ERRORS[code]) || MEDIA_ERRORS[4];
}

export default function PlyrDrivePlayer({ video, autoplay, onEnded }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onEndedRef = useRef(onEnded);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  const [status, setStatus] = useState<StreamStatus>({
    mode: "starting",
    detail: "Preparing stream…",
    tone: "idle",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    let cancelled = false;
    let player: Plyr | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    let container: HTMLElement | null = null;
    let onSourceError: ((event: Event) => void) | null = null;

    const fail = (message: string) => {
      if (cancelled) return;
      if (watchdog) clearTimeout(watchdog);
      setError(message);
    };

    const clearWatchdog = () => {
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = null;
      }
    };

    import("@/vendor/plyr/plyr.mjs")
      .then(({ default: PlyrClass }) => {
        if (cancelled) return;

        player = new PlyrClass(element, {
          controls: [
            "play-large",
            "restart",
            "rewind",
            "play",
            "fast-forward",
            "progress",
            "current-time",
            "duration",
            "mute",
            "volume",
            "captions",
            "settings",
            "pip",
            "airplay",
            "download",
            "fullscreen",
          ],
          settings: ["captions", "speed", "loop"],
          speed: { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 2] },
          tooltips: { controls: true, seek: true },
          googleDrive: {
            // The plugin uses a non-empty value to enable chunked streaming.
            // Our stream URL is same-origin, so no key is appended to it.
            apiKey: "oauth",
            chunked: true,
            chunkSize: 2 * 1024 * 1024,
            bufferAhead: 30,
            bufferBehind: 30,
          },
          urls: {
            googleDrive: {
              api: "/api/drive/stream/{0}",
              download: "/api/drive/stream/{0}",
              metadata: "/api/drive/files/{0}?fields=size",
              mp4box: "/vendor/mp4box/mp4box.all.min.js",
            },
          },
        });

        player.source = {
          type: "video",
          title: video.name,
          sources: [
            {
              src: `https://drive.google.com/file/d/${encodeURIComponent(video.id)}/view`,
              type: video.mimeType,
            },
          ],
        };

        player.on("loadedmetadata", () => {
          clearWatchdog();
          setError(null);
        });

        player.on("canplay", () => {
          clearWatchdog();
          if (autoplay && !cancelled) {
            Promise.resolve(player?.play()).catch(() => {
              // Browser autoplay policies may require another click.
            });
          }
        });

        player.on("ended", () => {
          if (!cancelled) onEndedRef.current();
        });

        player.on("error", () => {
          fail(errorFromMedia(player?.media ?? null));
        });

        container = player.elements.container;
        onSourceError = (event: Event) => {
          const target = event.target as HTMLElement | null;
          if (target?.tagName === "SOURCE") {
            fail(errorFromMedia(player?.media ?? null));
          }
        };
        container.addEventListener("error", onSourceError, true);

        pollTimer = setInterval(() => {
          if (cancelled || !player?.googleDriveStream) return;
          const stats = player.googleDriveStream.stats;

          if (stats.mode === "chunked") {
            setStatus({
              mode: stats.mode,
              detail: `${stats.requests} requests · ${megabytes(stats.bytes)}${
                stats.size ? ` of ${megabytes(stats.size)}` : ""
              }`,
              tone: "ok",
            });
          } else if (stats.mode === "progressive") {
            setStatus({
              mode: stats.mode,
              detail: stats.reason ? `Fallback: ${stats.reason}` : "Chunked mode unavailable",
              tone: "warn",
            });
          } else {
            setStatus({ mode: stats.mode, detail: "Preparing stream…", tone: "idle" });
          }
        }, 500);

        watchdog = setTimeout(() => {
          if (!cancelled && (player?.media.readyState ?? 0) < 1) {
            fail("Playback did not start. The signed-in account may not have access, the file may be over a download quota, or it may use an unsupported codec.");
          }
        }, 20_000);
      })
      .catch(() => {
        fail("The video player failed to load. Reload the page and try again.");
      });

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (watchdog) clearTimeout(watchdog);
      if (container && onSourceError) container.removeEventListener("error", onSourceError, true);
      player?.destroy();
    };
  }, [video.id, video.name, video.mimeType, autoplay]);

  return (
    <div className="player-shell">
      <div className="player-stage">
        <video ref={videoRef} playsInline controls preload="metadata" aria-label={video.name} />
      </div>

      <div className="player-meta-row">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`status-dot ${status.tone === "ok" ? "is-ok" : status.tone === "warn" ? "is-warn" : ""}`}
            aria-hidden="true"
          />
          <span className="truncate text-xs text-[var(--muted)]">
            {error ? "Playback problem" : formatStreamMode(status.mode)}
            {!error && status.detail ? <span className="text-[var(--faint)]"> · {status.detail}</span> : null}
          </span>
        </div>
      </div>

      {error ? (
        <div className="player-error" role="alert">
          <strong>Could not play this video</strong>
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
