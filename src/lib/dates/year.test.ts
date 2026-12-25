import { describe, expect, it } from "vitest";

import {
  addYears,
  getNextDay,
  getShownYear,
  getYearHref,
  getYearMonths,
} from "./year";

const TODAY = "2026-12-24";

describe("getYearMonths", () => {
  it.each([
    ["2026", 365, 28],
    ["2028", 366, 29],
  ])("has every day of %s once", (year, count, february) => {
    const months = getYearMonths(year);
    const days = months.flatMap(({ days }) => days);
    expect(months).toHaveLength(12);
    expect(new Set(days).size).toBe(count);
    expect([days[0], days.at(-1)]).toEqual([`${year}-01-01`, `${year}-12-31`]);
    expect(days.toSorted()).toEqual(days);
    expect(months[1].days).toHaveLength(february);
  });
});

describe("getShownYear", () => {
  it("shows the year in the address", () => {
    expect(getShownYear("2027", TODAY)).toBe("2027");
    expect(getShownYear("2001", TODAY)).toBe("2001");
  });

  it.each([undefined, "", "27", "2027-01", "0000", "2000", "9999", ["2027"]])(
    "shows this year for %j",
    (year) => {
      expect(getShownYear(year, TODAY)).toBe("2026");
    },
  );
});

describe("getYearHref", () => {
  it("leaves out the current year in the address", () => {
    expect(getYearHref("2026", TODAY)).toBe("/year");
    expect(getYearHref(addYears("2026", 1), TODAY)).toBe("/year?year=2027");
    expect(getYearHref(addYears("2026", -1), TODAY)).toBe("/year?year=2025");
  });
});

describe("getNextDay", () => {
  it.each([
    ["2026-03-31", "ArrowDown", "2026-04-01"],
    ["2026-03-01", "ArrowUp", "2026-02-28"],
    ["2026-03-15", "ArrowLeft", "2026-02-15"],
    ["2026-03-15", "ArrowRight", "2026-04-15"],
    // A shorter month.
    ["2026-01-31", "ArrowRight", "2026-02-28"],
    ["2028-03-31", "ArrowLeft", "2028-02-29"],
    // The year ends there.
    ["2026-01-01", "ArrowUp", null],
    ["2026-12-31", "ArrowDown", null],
    ["2026-01-15", "ArrowLeft", null],
    ["2026-12-15", "ArrowRight", null],
    ["2026-03-15", "Enter", null],
  ])("goes from %s with %s to %s", (date, key, next) => {
    expect(getNextDay(date, key)).toBe(next);
  });
});
