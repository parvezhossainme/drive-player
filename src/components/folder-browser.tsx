"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  ChevronRightIcon,
  ClockIcon,
  FolderIcon,
  PlayIcon,
  SearchIcon,
  VideoIcon,
  WarningIcon,
} from "@/components/icons";
import PlyrDrivePlayer from "@/components/player/plyr-drive-player";
import VideoThumb from "@/components/video-thumb";
import type { DriveVideo, FolderView } from "@/lib/drive/types";
import { folderHref } from "@/lib/drive/urls";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import { canPlayVideo, isKnownUnplayable, videoFormatLabel } from "@/lib/video-support";

const RECENTS_KEY = "drive-player:recents";

type Props = {
  folder: FolderView;
  initialVideoId: string | null;
};

function initialSelection(videos: DriveVideo[], requestedId: string | null): string | null {
  if (requestedId && videos.some((video) => video.id === requestedId)) return requestedId;
  return videos.find((video) => !isKnownUnplayable(video.mimeType))?.id ?? videos[0]?.id ?? null;
}

export default function FolderBrowser({ folder, initialVideoId }: Props) {
  const { videos, folders, breadcrumbs } = folder;
  const currentPath = useMemo(() => breadcrumbs.map((crumb) => crumb.id), [breadcrumbs]);

  const [selectedId, setSelectedId] = useState<string | null>(() => initialSelection(videos, initialVideoId));
  const [autoplay, setAutoplay] = useState(false);
  const [filter, setFilter] = useState("");
  const [support, setSupport] = useState<Record<string, boolean>>({});
  const playerAreaRef = useRef<HTMLElement>(null);

  const selected = videos.find((video) => video.id === selectedId) ?? null;
  const selectedIndex = selected ? videos.findIndex((video) => video.id === selected.id) : -1;

  const previous = useMemo(() => {
    for (let index = selectedIndex - 1; index >= 0; index -= 1) {
      if (support[videos[index].id] !== false) return videos[index];
    }
    return null;
  }, [selectedIndex, support, videos]);

  const next = useMemo(() => {
    for (let index = selectedIndex + 1; index < videos.length; index += 1) {
      if (support[videos[index].id] !== false) return videos[index];
    }
    return null;
  }, [selectedIndex, support, videos]);

  const filteredVideos = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return videos;
    return videos.filter((video) => video.name.toLowerCase().includes(query));
  }, [filter, videos]);

  useEffect(() => {
    const nextSupport: Record<string, boolean> = {};
    for (const video of videos) nextSupport[video.id] = canPlayVideo(video.mimeType);
    // Browser codec support can only be probed after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupport(nextSupport);

    if (!initialVideoId) {
      setSelectedId((current) => {
        if (current && nextSupport[current] === false) {
          return videos.find((video) => nextSupport[video.id] !== false)?.id ?? current;
        }
        return current;
      });
    }
  }, [initialVideoId, videos]);

  useEffect(() => {
    if (!selectedId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("v", selectedId);
    url.searchParams.delete("reauth");
    window.history.replaceState(null, "", url);
  }, [selectedId]);

  useEffect(() => {
    const root = breadcrumbs[0];
    if (!root) return;
    try {
      const stored = JSON.parse(localStorage.getItem(RECENTS_KEY) || "[]") as Array<{
        id: string;
        name: string;
        openedAt: number;
      }>;
      const recent = Array.isArray(stored) ? stored : [];
      const nextRecents = [
        { id: root.id, name: root.name, openedAt: Date.now() },
        ...recent.filter((item) => item && item.id !== root.id),
      ].slice(0, 8);
      localStorage.setItem(RECENTS_KEY, JSON.stringify(nextRecents));
    } catch {
      // Storage is optional.
    }
  }, [breadcrumbs]);

  function selectVideo(video: DriveVideo) {
    setAutoplay(true);
    setSelectedId(video.id);
    if (playerAreaRef.current && window.matchMedia("(max-width: 1023px)").matches) {
      playerAreaRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleEnded() {
    if (next) selectVideo(next);
  }

  const selectedMeta = selected
    ? [
        videoFormatLabel(selected.mimeType),
        formatDuration(selected.durationMs),
        formatBytes(selected.size),
        formatDate(selected.modifiedTime),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const selectedUnsupported = selected ? support[selected.id] === false : false;

  return (
    <main className="folder-page">
      <div className="breadcrumbs-row">
        <nav aria-label="Breadcrumb" className="breadcrumbs">
          <Link href="/" className="breadcrumb-link">
            Home
          </Link>
          {breadcrumbs.map((crumb, index) => {
            const isCurrent = index === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.id}-${index}`} className="breadcrumb-segment">
                <ChevronRightIcon className="size-3.5 shrink-0 text-[var(--faint)]" />
                {isCurrent ? (
                  <span className="breadcrumb-current" aria-current="page">
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={folderHref(currentPath.slice(0, index + 1))} prefetch={false} className="breadcrumb-link">
                    {crumb.name}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>
        <Link href="/" className="btn-ghost hidden sm:inline-flex">
          Change folder
        </Link>
      </div>

      <div className="folder-grid">
        <section ref={playerAreaRef} className="player-column" aria-label="Video player">
          {selected ? (
            <>
              <div className="player-heading">
                <div className="min-w-0">
                  <p className="eyebrow">Now playing</p>
                  <h1 className="player-title" title={selected.name}>
                    {selected.name}
                  </h1>
                </div>
                <div className="player-nav">
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => previous && selectVideo(previous)}
                    disabled={!previous}
                    aria-label="Previous video"
                    title="Previous video"
                  >
                    <ChevronRightIcon className="size-4 rotate-180" />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => next && selectVideo(next)}
                    disabled={!next}
                    aria-label="Next video"
                    title="Next video"
                  >
                    <ChevronRightIcon className="size-4" />
                  </button>
                </div>
              </div>

              <PlyrDrivePlayer
                key={selected.id}
                video={selected}
                autoplay={autoplay}
                onEnded={handleEnded}
              />

              {selectedUnsupported ? (
                <div className="format-warning" role="status">
                  <WarningIcon className="mt-0.5 size-4 shrink-0" />
                  <span>
                    This is {videoFormatLabel(selected.mimeType)}. Most browsers cannot play that format — convert it to
                    MP4 (H.264/AAC) or WebM for reliable playback.
                  </span>
                </div>
              ) : null}

              <div className="video-details">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--muted)]">
                  <span>{selectedMeta}</span>
                  {selected.width && selected.height ? (
                    <span className="text-[var(--faint)]">
                      {selected.width} × {selected.height}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-[var(--faint)]">
                  Streaming directly from Google Drive. Seeking and chunked playback use the Drive API.
                </p>
              </div>
            </>
          ) : (
            <div className="empty-player">
              <span className="empty-icon">
                <VideoIcon className="size-7" />
              </span>
              <h1 className="text-xl font-semibold text-[var(--text)]">
                {folders.length > 0 ? "No videos in this folder" : "This folder is empty"}
              </h1>
              <p className="mt-2 max-w-md text-sm text-[var(--muted)]">
                {folders.length > 0
                  ? "Open a subfolder from the list to find its videos."
                  : "Add a video to this folder in Google Drive, then reload the page."}
              </p>
            </div>
          )}
        </section>

        <aside className="playlist-panel" aria-label="Folder contents">
          {folders.length > 0 ? (
            <section className="mb-6">
              <div className="section-heading">
                <h2>Folders</h2>
                <span className="count-pill">{folders.length}</span>
              </div>
              <ul className="grid gap-1.5">
                {folders.map((child) => (
                  <li key={child.id}>
                    <Link
                      href={folderHref([...currentPath, child.id])}
                      prefetch={false}
                      className="folder-row"
                    >
                      <span className="folder-row-icon">
                        <FolderIcon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{child.name}</span>
                      <ChevronRightIcon className="size-4 shrink-0 text-[var(--faint)]" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <div className="section-heading">
              <h2>Videos</h2>
              <span className="count-pill">{videos.length}</span>
            </div>

            {videos.length > 0 ? (
              <>
                <div className="playlist-search">
                  <SearchIcon className="size-4 shrink-0 text-[var(--faint)]" />
                  <label htmlFor="playlist-filter" className="sr-only">
                    Filter videos
                  </label>
                  <input
                    id="playlist-filter"
                    type="search"
                    placeholder="Filter videos"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    autoComplete="off"
                  />
                </div>

                {filteredVideos.length > 0 ? (
                  <ul className="video-list">
                    {filteredVideos.map((video, index) => {
                      const active = video.id === selectedId;
                      const unsupported = support[video.id] === false;
                      return (
                        <li key={video.id}>
                          <button
                            type="button"
                            onClick={() => selectVideo(video)}
                            className={`video-row ${active ? "is-active" : ""}`}
                            aria-current={active ? "true" : undefined}
                          >
                            <span className="video-thumb-wrap">
                              <VideoThumb src={video.thumbnailUrl} alt="" className="video-thumb" />
                              <span className="video-index">{String(index + 1).padStart(2, "0")}</span>
                              {active ? (
                                <span className="video-playing-mark" aria-hidden="true">
                                  <PlayIcon className="size-3.5" />
                                </span>
                              ) : null}
                            </span>
                            <span className="min-w-0 flex-1 text-left">
                              <span className="video-name" title={video.name}>
                                {video.name}
                              </span>
                              <span className="video-sub">
                                {unsupported ? (
                                  <span className="text-[var(--warn)]">May not play</span>
                                ) : (
                                  <>
                                    {formatDuration(video.durationMs) || videoFormatLabel(video.mimeType)}
                                    {formatBytes(video.size) ? ` · ${formatBytes(video.size)}` : ""}
                                  </>
                                )}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-[var(--muted)]">No videos match “{filter}”.</p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-[var(--muted)]">
                {folders.length > 0 ? "Videos are inside the subfolders above." : "No video files here yet."}
              </p>
            )}
          </section>
        </aside>
      </div>

      <footer className="folder-footer">
        <ClockIcon className="size-3.5" />
        <span>Folder contents are fetched live from your Drive. Reload to see new uploads.</span>
      </footer>
    </main>
  );
}
