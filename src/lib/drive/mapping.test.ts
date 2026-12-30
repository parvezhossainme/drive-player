import { describe, expect, it } from "vitest";

import { mapChildren } from "./mapping";

describe("mapChildren", () => {
  it("splits folders and videos and sorts naturally", () => {
    const result = mapChildren([
      { id: "v10", name: "Episode 10.mp4", mimeType: "video/mp4", size: "1048576" },
      { id: "v2", name: "Episode 2.mp4", mimeType: "video/mp4" },
      { id: "f2", name: "Season 2", mimeType: "application/vnd.google-apps.folder" },
      { id: "f1", name: "Season 1", mimeType: "application/vnd.google-apps.folder" },
      { id: "doc", name: "Notes", mimeType: "application/vnd.google-apps.document" },
      { id: "audio", name: "Track.mp3", mimeType: "audio/mpeg" },
      { id: "shortcut", name: "Shortcut", mimeType: "application/vnd.google-apps.shortcut" },
    ]);

    expect(result.folders.map((folder) => folder.name)).toEqual(["Season 1", "Season 2"]);
    expect(result.videos.map((video) => video.name)).toEqual(["Episode 2.mp4", "Episode 10.mp4"]);
  });

  it("maps video metadata", () => {
    const result = mapChildren([
      {
        id: "abc",
        name: "Clip.mp4",
        mimeType: "video/mp4",
        size: "2048",
        modifiedTime: "2026-03-12T10:00:00.000Z",
        videoMediaMetadata: { durationMillis: "125000", width: 1920, height: 1080 },
      },
    ]);

    expect(result.videos[0]).toEqual({
      id: "abc",
      name: "Clip.mp4",
      mimeType: "video/mp4",
      size: 2048,
      durationMs: 125000,
      width: 1920,
      height: 1080,
      modifiedTime: "2026-03-12T10:00:00.000Z",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=abc&sz=w480",
    });
  });

  it("handles missing metadata", () => {
    const result = mapChildren([{ id: "abc", name: "Clip.mov", mimeType: "video/quicktime" }]);
    expect(result.videos[0]).toMatchObject({
      mimeType: "video/quicktime",
      size: null,
      durationMs: null,
      width: null,
      height: null,
      modifiedTime: null,
    });
  });

  it("skips items without an id or name", () => {
    expect(mapChildren([{ mimeType: "video/mp4" }, { id: "x", mimeType: "video/mp4" }])).toEqual({
      folders: [],
      videos: [],
    });
  });
});
