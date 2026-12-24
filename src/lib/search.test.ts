import { describe, expect, it } from "vitest";

import {
  containsWords,
  findByName,
  getSearchWords,
  SEARCH_MAX_LENGTH,
  splitAtWords,
  toLikePattern,
} from "./search";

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

describe("findByName", () => {
  const find = (...words: string[]) =>
    findByName(
      ["Roof terrace", "New roof", "Terrace roof", "Lisbon"],
      words,
      (name) => name,
    );

  it("needs every word and puts names that start with the first one on top", () => {
    expect(find("roof")).toEqual(["Roof terrace", "New roof", "Terrace roof"]);
    expect(find("TERR", "roof")).toEqual(["Terrace roof", "Roof terrace"]);
    expect(find("roof", "lisbon")).toEqual([]);
    expect(find()).toEqual([]);
  });
});

describe("containsWords", () => {
  it("ignores case", () => {
    expect(containsWords("Call Ärztin", ["ÄRZT", "call"])).toBe(true);
    expect(containsWords("Call Ärztin", ["Anna"])).toBe(false);
  });
});

describe("splitAtWords", () => {
  const marked = (text: string, ...words: string[]) =>
    splitAtWords(text, words)
      .map(({ text, match }) => (match ? `[${text}]` : text))
      .join("");

  it("marks every word, the longest match first", () => {
    expect(marked("A roof and a rooftop", "roof", "rooftop")).toBe(
      "A [roof] and a [rooftop]",
    );
    expect(marked("Roof", "roof")).toBe("[Roof]");
    expect(marked("No words")).toBe("No words");
  });

  it("treats special characters as text", () => {
    expect(marked("1.5 (net) a+b \\ [x]", ".", "(net)", "a+b", "\\")).toBe(
      "1[.]5 [(net)] [a+b] [\\] [x]",
    );
  });
});

describe("toLikePattern", () => {
  it("escapes wildcards", () => {
    expect(toLikePattern("50%_\\")).toBe("%50\\%\\_\\\\%");
  });
});
