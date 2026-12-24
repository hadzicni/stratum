import { describe, expect, it } from "vitest";

import { MAX_RECENT_ITEM_LENGTH, parseRecentItem } from "./recent-item";

describe("parseRecentItem", () => {
  it("takes IDs and names", () => {
    const longest = "a".repeat(MAX_RECENT_ITEM_LENGTH);
    expect(parseRecentItem("Board")).toBe("Board");
    expect(parseRecentItem(longest)).toBe(longest);
  });

  it.each([
    [""],
    ["a".repeat(MAX_RECENT_ITEM_LENGTH + 1)],
    ["a\0b"],
    [null],
    [undefined],
    [["Board"]],
  ])("rejects %j", (value) => {
    expect(parseRecentItem(value)).toBeNull();
  });
});
