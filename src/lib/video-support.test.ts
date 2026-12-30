import { describe, expect, it } from "vitest";

import { isKnownUnplayable, videoFormatLabel } from "./video-support";

describe("isKnownUnplayable", () => {
  it("flags containers that are unreliable in browsers", () => {
    expect(isKnownUnplayable("video/x-matroska")).toBe(true);
    expect(isKnownUnplayable("video/x-msvideo")).toBe(true);
    expect(isKnownUnplayable("video/x-flv")).toBe(true);
  });

  it("does not flag common web formats", () => {
    expect(isKnownUnplayable("video/mp4")).toBe(false);
    expect(isKnownUnplayable("video/webm")).toBe(false);
    expect(isKnownUnplayable("video/quicktime")).toBe(false);
  });
});

describe("videoFormatLabel", () => {
  it("turns MIME types into short labels", () => {
    expect(videoFormatLabel("video/mp4")).toBe("MP4");
    expect(videoFormatLabel("video/x-matroska")).toBe("MATROSKA");
    expect(videoFormatLabel("video/quicktime")).toBe("QUICKTIME");
  });
});
