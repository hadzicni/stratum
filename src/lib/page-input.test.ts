import { describe, expect, it } from "vitest";

import { MAX_PAGE_TITLE_LENGTH, parsePageTitle } from "./page-input";

describe("parsePageTitle", () => {
  it("trims and keeps the title on one line", () => {
    expect(parsePageTitle(" Trip\n to  Rome ")).toEqual({
      text: "Trip to Rome",
    });
  });

  it("allows an empty title", () => {
    expect(parsePageTitle("  ")).toEqual({ text: "" });
  });

  it("rejects long titles and null bytes", () => {
    expect(
      parsePageTitle("a".repeat(MAX_PAGE_TITLE_LENGTH + 1)),
    ).toHaveProperty("error");
    expect(parsePageTitle("a\0")).toHaveProperty("error");
  });
});
