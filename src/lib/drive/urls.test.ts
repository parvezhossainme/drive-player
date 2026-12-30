import { describe, expect, it } from "vitest";

import { folderHref, parseDriveLink, parseFolderInput } from "./urls";

const FOLDER_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";

describe("parseDriveLink", () => {
  it("reads a standard folder link", () => {
    expect(parseDriveLink(`https://drive.google.com/drive/folders/${FOLDER_ID}?usp=sharing`)).toEqual({
      ok: true,
      link: { kind: "folder", id: FOLDER_ID, resourceKey: null },
    });
  });

  it("reads an account-scoped folder link", () => {
    expect(parseDriveLink(`https://drive.google.com/drive/u/2/folders/${FOLDER_ID}`)).toEqual({
      ok: true,
      link: { kind: "folder", id: FOLDER_ID, resourceKey: null },
    });
  });

  it("reads a file link", () => {
    expect(parseDriveLink(`https://drive.google.com/file/d/${FOLDER_ID}/view?usp=drive_link`)).toEqual({
      ok: true,
      link: { kind: "file", id: FOLDER_ID, resourceKey: null },
    });
  });

  it("keeps an ambiguous open link as an id", () => {
    expect(parseDriveLink(`https://drive.google.com/open?id=${FOLDER_ID}`)).toEqual({
      ok: true,
      link: { kind: "id", id: FOLDER_ID, resourceKey: null },
    });
  });

  it("reads a raw id", () => {
    expect(parseDriveLink(`  ${FOLDER_ID}  `)).toEqual({
      ok: true,
      link: { kind: "id", id: FOLDER_ID, resourceKey: null },
    });
  });

  it("accepts the root alias for My Drive", () => {
    expect(parseDriveLink("root")).toEqual({
      ok: true,
      link: { kind: "id", id: "root", resourceKey: null },
    });
    expect(parseFolderInput("root")).toEqual({ ok: true, id: "root" });
  });

  it("captures resourcekey", () => {
    const parsed = parseDriveLink(
      `https://drive.google.com/drive/folders/${FOLDER_ID}?resourcekey=0-abc_123`,
    );
    expect(parsed).toEqual({
      ok: true,
      link: { kind: "folder", id: FOLDER_ID, resourceKey: "0-abc_123" },
    });
  });

  it("rejects other hosts and missing ids", () => {
    expect(parseDriveLink("https://example.com/drive/folders/abc")).toEqual({ ok: false, reason: "not-drive" });
    expect(parseDriveLink("https://drive.google.com/drive/my-drive")).toEqual({ ok: false, reason: "no-id" });
    expect(parseDriveLink("")).toEqual({ ok: false, reason: "empty" });
  });
});

describe("parseFolderInput", () => {
  it("accepts a folder link", () => {
    expect(parseFolderInput(`https://drive.google.com/drive/folders/${FOLDER_ID}`)).toEqual({
      ok: true,
      id: FOLDER_ID,
    });
  });

  it("explains file links", () => {
    const result = parseFolderInput(`https://drive.google.com/file/d/${FOLDER_ID}/view`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/video link/i);
  });

  it("rejects resourcekey links", () => {
    const result = parseFolderInput(
      `https://drive.google.com/drive/folders/${FOLDER_ID}?resourcekey=0-abc`,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/resource key/i);
  });
});

describe("folderHref", () => {
  it("builds an encoded nested path", () => {
    expect(folderHref(["root", "sub/1"])).toBe("/folders/root/sub%2F1");
  });
});
