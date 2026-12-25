import { describe, expect, it } from "vitest";

import { completeList, parseListTag, suggestLists } from "./list-tag";

describe("parseListTag", () => {
  const LISTS = ["Work", "Work trips", "Home"].map((name) => ({
    id: name,
    name,
  }));

  it.each([
    ["Call Anna #Work", "Call Anna", "Work"],
    ["Call  Anna #work ", "Call Anna", "Work"],
    ["#Home Call Anna", "Call Anna", "Home"],
    ["Call #home Anna", "Call Anna", "Home"],
    ["Call Anna #Work trips", "Call Anna", "Work trips"],
    // A date is only text.
    ["Call Anna #Work on Monday", "Call Anna on Monday", "Work"],
    // Not finished yet.
    ["Call Anna #", "Call Anna", undefined],
    ["Call Anna #h", "Call Anna", "Home"],
  ])("finds the list in %j", (text, title, listId) => {
    expect(parseListTag(text, LISTS)).toEqual({ title, listId });
  });

  it.each([
    "",
    "Call Anna",
    "Call Anna tomorrow",
    "Water the plants every Monday",
    "Fix #12",
    "Learn C#Work",
    "#Work",
    "#wo",
    "Read about #homes",
    "Call Anna #Garden",
  ])("finds no list in %j", (text) => {
    expect(parseListTag(text, LISTS)).toBeNull();
  });
});

describe("suggestLists", () => {
  const LISTS = ["Work", "Work trips", "Home"].map((name) => ({
    id: name,
    name,
  }));
  const suggest = (text: string) =>
    suggestLists(text, LISTS).map(({ name }) => name);

  it("finds the lists that a name could become", () => {
    expect(suggest("Call Anna #")).toEqual(["Work", "Work trips", "Home"]);
    expect(suggest("Call Anna #ho")).toEqual(["Home"]);
    // Already complete, but there is a longer one.
    expect(suggest("Call Anna #Work")).toEqual(["Work trips"]);
    expect(suggest("#work t")).toEqual(["Work trips"]);
  });

  it("stays quiet otherwise", () => {
    expect(suggest("Call Anna")).toEqual([]);
    expect(suggest("Call Anna #12")).toEqual([]);
    expect(suggest("Learn C#")).toEqual([]);
  });

  it("completes the name", () => {
    expect(completeList("Call #1 Anna #wo", { id: "a", name: "$& Work" })).toBe(
      "Call #1 Anna #$& Work ",
    );
  });
});
