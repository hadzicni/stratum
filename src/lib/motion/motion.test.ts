import { describe, expect, it } from "vitest";

import { parseDuration } from "./motion";

describe("parseDuration", () => {
  it.each([
    ["460ms", 460],
    [" 460ms ", 460],
    ["0.46s", 460],
    [".14s", 140],
    ["1s", 1000],
    ["0ms", 0],
    ["", 0],
    ["calm", 0],
  ])("reads %j as %i ms", (value, expected) => {
    expect(parseDuration(value)).toBe(expected);
  });
});
