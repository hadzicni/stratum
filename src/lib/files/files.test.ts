import { expect, it } from "vitest";

import {
  formatSize,
  getImageType,
  MAX_FILE_NAME_LENGTH,
  parseFileName,
  toStoredName,
} from "./files";

const bytes = (text: string) =>
  Uint8Array.from(text, (character) => character.charCodeAt(0));

it("knows an image by what is in it", () => {
  expect(getImageType(bytes("\xff\xd8\xff\xe0 and more"))).toBe("image/jpeg");
  expect(getImageType(bytes("\x89PNG\r\n\x1a\n and more"))).toBe("image/png");
  expect(getImageType(bytes("GIF87a..."))).toBe("image/gif");
  expect(getImageType(bytes("GIF89a..."))).toBe("image/gif");
  expect(getImageType(bytes("RIFF\x10\0\n\0WEBPVP8 "))).toBe("image/webp");
});

it("takes nothing else for an image", () => {
  for (const text of [
    "",
    "\xff\xd8",
    "PNG",
    " \x89PNG\r\n\x1a\n",
    "GIF88a",
    "RIFF\x10\0\0\0WAVEfmt ",
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    "<!doctype html><script>alert(1)</script>",
    "%PDF-1.7",
  ]) {
    expect(getImageType(bytes(text))).toBeNull();
  }
});

it("makes a name that can be shown and saved", () => {
  expect(toStoredName("Lease (signed).pdf")).toBe("Lease (signed).pdf");
  expect(toStoredName("../../etc/passwd")).toBe(".. .. etc passwd");
  expect(toStoredName("a\0b\r\nc.txt")).toBe("a b c.txt");
  // Would show "gpj.exe" as "exe.jpg".
  expect(toStoredName("photo\u202Egpj.exe")).toBe("photo gpj.exe");
  expect(toStoredName("u\u0308ber.txt")).toBe("über.txt");
  expect(toStoredName("\ud800.txt")).toBe("\uFFFD.txt");
  expect(toStoredName(" ")).toBe("File");
  expect(toStoredName(".env")).toBe(".env");
  const long = toStoredName(`${"🚲".repeat(300)}.jpeg`);
  expect([...long]).toHaveLength(MAX_FILE_NAME_LENGTH);
  expect(long).toMatch(/🚲\.jpeg$/u);
});

it("reads the name from a header", () => {
  expect(parseFileName(encodeURIComponent("Größe 1.png"))).toBe("Größe 1.png");
  for (const header of [null, "", "%", "%E0%A4%A"]) {
    expect(parseFileName(header)).toBeNull();
  }
});

it("writes sizes", () => {
  expect([0, 1, 999, 1000, 1234, 12_345].map(formatSize)).toEqual([
    "0 bytes",
    "1 byte",
    "999 bytes",
    "1 KB",
    "1.2 KB",
    "12 KB",
  ]);
  expect([999_499, 999_999, 9_960_000, 500_000_000].map(formatSize)).toEqual([
    "999 KB",
    "1 MB",
    "10 MB",
    "500 MB",
  ]);
});
