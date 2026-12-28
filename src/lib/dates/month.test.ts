import { describe, expect, it } from "vitest";

import {
  addMonths,
  getMonthDays,
  getMonthHref,
  getMonthTitle,
  getShownMonth,
  toColumns,
  toWeeks,
} from "./month";

const TODAY = "2026-12-24";

describe("getMonthDays", () => {
  it.each([
    // Starts and ends within a week.
    ["2026-12", "2026-11-30", "2027-01-03", 35],
    // Ends with a Sunday.
    ["2027-01", "2026-12-28", "2027-01-31", 35],
    // Four weeks, from a Monday to a Sunday.
    ["2027-02", "2027-02-01", "2027-02-28", 28],
    ["2027-05", "2027-04-26", "2027-06-06", 42],
  ])("covers all weeks of %s", (month, first, last, length) => {
    const days = getMonthDays(month, 1);
    expect([days[0], days.at(-1), days.length]).toEqual([first, last, length]);
  });

  it("starts its weeks with another day", () => {
    const days = getMonthDays("2026-12", 0);
    expect([days[0], days.at(-1)]).toEqual(["2026-11-29", "2027-01-02"]);
    // Four weeks from a Saturday on.
    expect(getMonthDays("2025-02", 6)).toHaveLength(28);
    expect(toWeeks(days).map((week) => week[0])).toEqual(toColumns(days)[0]);
  });

  it("splits into weekdays", () => {
    const columns = toColumns(getMonthDays("2026-12", 1));
    expect(columns).toHaveLength(7);
    expect(columns[3]).toContain(TODAY);
    expect(columns[0].slice(0, 2)).toEqual(["2026-11-30", "2026-12-07"]);
  });
});

describe("addMonths", () => {
  it("goes over the end of a year", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("getShownMonth", () => {
  it("shows the month in the address", () => {
    expect(getShownMonth("2027-02", TODAY)).toBe("2027-02");
  });

  it.each([
    undefined,
    "",
    "2027",
    "2027-13",
    "2027-2",
    "0000-01",
    "8999-12",
    "9999-12",
    ["2027-01"],
  ])("shows this month for %j", (month) => {
    expect(getShownMonth(month, TODAY)).toBe("2026-12");
  });
});

describe("getMonthHref and getMonthTitle", () => {
  it("leaves out the current month in the address", () => {
    expect(getMonthHref("2026-12", TODAY)).toBe("/month");
    expect(getMonthHref("2027-01", TODAY)).toBe("/month?month=2027-01");
    expect(getMonthTitle("2027-01")).toBe("January 2027");
  });
});
