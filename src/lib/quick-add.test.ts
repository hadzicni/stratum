import { describe, expect, it } from "vitest";

import { parseQuickAdd } from "./quick-add";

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
});
