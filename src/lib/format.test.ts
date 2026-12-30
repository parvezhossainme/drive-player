import { describe, expect, it } from "vitest";

import { formatBytes, formatDuration, formatStreamMode } from "./format";

describe("formatDuration", () => {
  it("formats minutes and hours", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(125_000)).toBe("2:05");
    expect(formatDuration(3_725_000)).toBe("1:02:05");
  });

  it("returns null for missing values", () => {
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(Number.NaN)).toBeNull();
  });
});

describe("formatBytes", () => {
  it("formats common sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(104_857_600)).toBe("100 MB");
    expect(formatBytes(null)).toBeNull();
  });
});

describe("formatStreamMode", () => {
  it("labels stream modes", () => {
    expect(formatStreamMode("chunked")).toBe("Chunked streaming");
    expect(formatStreamMode("progressive")).toBe("Progressive playback");
    expect(formatStreamMode("starting")).toBe("Preparing stream");
  });
});
