import { describe, expect, it } from "vitest";

import {
  countWords,
  describeWords,
  getVersionsHref,
  groupVersions,
  isLargeLoss,
} from "./page-versions";

describe("isLargeLoss", () => {
  const text = "a".repeat(1000);

  it("notices when more than half of a longer text goes", () => {
    expect(isLargeLoss(text, "")).toBe(true);
    expect(isLargeLoss(text, text.slice(501))).toBe(true);
  });

  it("leaves out what is usual while writing", () => {
    expect(isLargeLoss(text, text.slice(500))).toBe(false);
    expect(isLargeLoss(text, `${text}b`)).toBe(false);
    expect(isLargeLoss("A short line", "")).toBe(false);
  });
});

it("counts and describes words", () => {
  expect(countWords("")).toBe(0);
  expect(countWords("  one\ntwo  three ")).toBe(3);
  expect([0, 1, 1240].map(describeWords)).toEqual([
    "No words",
    "1 word",
    "1,240 words",
  ]);
});

it("links to the versions of a page, or to one of them", () => {
  expect(getVersionsHref("a")).toBe("/pages/a/versions");
  expect(getVersionsHref("a", "b")).toBe("/pages/a/versions?version=b");
});

it("groups versions by the day in the time zone of the user", () => {
  const versions = ["2026-12-24T23:30Z", "2026-12-24T22:30Z"].map((time) => ({
    editedAt: new Date(time),
  }));
  expect(groupVersions(versions, "Europe/Zurich")).toEqual([
    ["2026-12-25", [versions[0]]],
    ["2026-12-24", [versions[1]]],
  ]);
  expect(groupVersions(versions, "UTC")).toEqual([["2026-12-24", versions]]);
});
