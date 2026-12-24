import { describe, expect, it } from "vitest";

import {
  formatDueDate,
  getDayParts,
  isTomorrow,
  parseDueDate,
} from "./due-date";

describe("parseDueDate", () => {
  it.each(["2026-12-24", "2028-02-29", "2000-01-01", "9999-12-31"])(
    "accepts %s",
    (value) => {
      expect(parseDueDate(value)).toBe(value);
    },
  );

  it.each([
    "",
    "2026-02-30",
    "2027-02-29",
    "2026-13-01",
    "1999-12-31",
    "0026-12-24",
    "12026-12-24",
    "2026-12-24T00:00:00Z",
    "2026-12-24\n",
    "today",
    null,
    20261224,
  ])("rejects %j", (value) => {
    expect(parseDueDate(value)).toBeNull();
  });
});

describe("formatDueDate", () => {
  it("shows the year only if it differs", () => {
    expect(formatDueDate("2026-12-25", "2026-12-24")).toBe("Fri, Dec 25");
    expect(formatDueDate("2027-01-01", "2026-12-24")).toBe("Fri, Jan 1, 2027");
  });
});

describe("getDayParts", () => {
  it("splits off the day and shows the year only if it differs", () => {
    expect(getDayParts("2026-12-05", "2026-12-04")).toEqual({
      day: "5",
      rest: "Sat, Dec",
    });
    expect(getDayParts("2027-01-01", "2026-12-24")).toEqual({
      day: "1",
      rest: "Fri, Jan 2027",
    });
  });
});

describe("isTomorrow", () => {
  it("compares calendar days across months and years", () => {
    expect(isTomorrow("2027-01-01", "2026-12-31")).toBe(true);
    expect(isTomorrow("2026-12-31", "2026-12-31")).toBe(false);
    expect(isTomorrow("2027-01-02", "2026-12-31")).toBe(false);
  });
});
