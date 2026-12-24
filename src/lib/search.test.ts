import { describe, expect, it } from "vitest";

import { getSearchWords, SEARCH_MAX_LENGTH } from "./search";

describe("getSearchWords", () => {
  it.each([
    ["milk", ["milk"]],
    ["  buy \n milk ", ["buy", "milk"]],
    ["milk milk", ["milk"]],
    ["a\0b", ["a", "b"]],
    ["", []],
    ["   ", []],
  ])("splits %j", (query, expected) => {
    expect(getSearchWords(query)).toEqual(expected);
  });

  it("ignores missing and repeated parameters", () => {
    expect(getSearchWords(undefined)).toEqual([]);
    expect(getSearchWords(["a", "b"])).toEqual([]);
  });

  it("cuts off long text", () => {
    expect(getSearchWords("a".repeat(SEARCH_MAX_LENGTH + 1))).toEqual([
      "a".repeat(SEARCH_MAX_LENGTH),
    ]);
  });
});
