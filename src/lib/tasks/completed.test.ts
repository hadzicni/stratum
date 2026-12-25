import { describe, expect, it } from "vitest";

import { getCompletedHref, parseShown } from "./completed";

describe("parseShown", () => {
  it("reads a multiple of 100", () => {
    expect(parseShown("300")).toBe(300);
    expect(parseShown("101")).toBe(200);
  });

  it("takes anything else for the start, and has an end", () => {
    for (const value of [
      undefined,
      "",
      "0",
      "-5",
      "x",
      "Infinity",
      ["1", "2"],
    ]) {
      expect(parseShown(value)).toBe(100);
    }
    expect(parseShown("99999999")).toBe(10_000);
  });
});

describe("getCompletedHref", () => {
  it("only says what is not the default", () => {
    expect(getCompletedHref([])).toBe("/completed");
    expect(getCompletedHref([], 200)).toBe("/completed?show=200");
    expect(getCompletedHref(["a", "none"])).toBe("/completed?list=a,none");
    expect(getCompletedHref(["a"], 200)).toBe("/completed?list=a&show=200");
  });
});
