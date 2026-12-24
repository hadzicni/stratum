import { describe, expect, it } from "vitest";

import { completeList, parseQuickAdd, suggestLists } from "./quick-add";

// A Thursday.
const TODAY = "2026-12-24";

describe("parseQuickAdd", () => {
  it.each([
    ["Call Anna today", "2026-12-24"],
    ["Call Anna tomorrow", "2026-12-25"],
    ["  Call   Anna  TOMORROW ", "2026-12-25"],
    ["Call Anna next week", "2026-12-31"],
    ["Call Anna in 1 day", "2026-12-25"],
    ["Call Anna in 2 weeks", "2027-01-07"],
    ["Call Anna friday", "2026-12-25"],
    ["Call Anna on Monday", "2026-12-28"],
    ["Call Anna next monday", "2026-12-28"],
    ["Call Anna thursday", "2026-12-31"],
    ["Call Anna Dec 24", "2026-12-24"],
    ["Call Anna on January 8th", "2027-01-08"],
    ["Call Anna 8 jan", "2027-01-08"],
    ["Call Anna Jan 8, 2028", "2028-01-08"],
    ["Call Anna 2027-02-01", "2027-02-01"],
  ])("finds the date in %j", (text, dueDate) => {
    expect(parseQuickAdd(text, TODAY)).toEqual({
      title: "Call Anna",
      dueDate,
      repeat: null,
    });
  });

  it.each([
    ["Water plants every day", TODAY, "daily"],
    ["Water plants every week", TODAY, "weekly"],
    ["Water plants every month", TODAY, "monthly"],
    ["Water plants every year", TODAY, "yearly"],
    ["Water plants every thursday", TODAY, "weekly"],
    ["Water plants every Monday", "2026-12-28", "weekly"],
  ])("finds the repetition in %j", (text, dueDate, repeat) => {
    expect(parseQuickAdd(text, TODAY)).toEqual({
      title: "Water plants",
      dueDate,
      repeat,
    });
  });

  it.each([
    "",
    "Buy milk",
    "tomorrow",
    "Read Monday Magazine",
    "Look at the sun",
    "Call Annatomorrow",
    "Order part 2027-02-30",
    "Meet on Feb 30",
    "Pay invoice 12",
  ])("leaves %j alone", (text) => {
    expect(parseQuickAdd(text, TODAY)).toBeNull();
  });

  const LISTS = ["Work", "Work trips", "Home"].map((name) => ({
    id: name,
    name,
  }));

  it.each([
    ["Call Anna tomorrow #Work", "2026-12-25", "Work"],
    ["Call Anna #work tomorrow", "2026-12-25", "Work"],
    ["#Home Call Anna", undefined, "Home"],
    ["Call #home Anna", undefined, "Home"],
    ["Call Anna #Work trips on Monday", "2026-12-28", "Work trips"],
    ["Call Anna #home no date", null, "Home"],
    ["Call Anna no date #home", null, "Home"],
    ["Call Anna No Date", null, undefined],
    // Not finished yet.
    ["Call Anna tomorrow #", "2026-12-25", undefined],
    ["Call Anna tomorrow #h", "2026-12-25", "Home"],
  ])("finds the list and the date in %j", (text, dueDate, listId) => {
    expect(parseQuickAdd(text, TODAY, LISTS)).toEqual({
      title: "Call Anna",
      dueDate,
      repeat: null,
      listId,
    });
  });

  it.each([
    "Fix #12",
    "Learn C#Work",
    "#Work",
    "#wo",
    "Read about #homes",
    "Call Anna #Garden",
    "no date",
  ])("finds no list in %j", (text) => {
    expect(parseQuickAdd(text, TODAY, LISTS)).toBeNull();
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
