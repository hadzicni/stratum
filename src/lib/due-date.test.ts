import { describe, expect, it } from "vitest";

import {
  formatDueDate,
  formatFullDate,
  formatLongDate,
  formatShortDate,
  fromLocalDate,
  getDayParts,
  isTomorrow,
  parseDueDate,
  toLocalDate,
} from "./due-date";

describe("parseDueDate", () => {
  it.each(["2026-12-24", "2028-02-29", "2000-01-01", "8999-12-31"])(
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
    "9000-01-01",
    "9999-12-31",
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
    expect(formatDueDate("2026-12-25", "2026-12-24")).toBe("Fri, 25 Dec");
    expect(formatDueDate("2027-01-01", "2026-12-24")).toBe("Fri, 1 Jan 2027");
  });
});

describe("formatShortDate", () => {
  it("leaves out the weekday, and the year if it is this one", () => {
    expect(formatShortDate("2026-12-21", "2026-12-24")).toBe("21 Dec");
    expect(formatShortDate("2025-12-21", "2026-01-02")).toBe("21 Dec 2025");
  });
});

describe("formatLongDate and formatFullDate", () => {
  it("write out the month", () => {
    expect(formatLongDate("2026-12-04")).toBe("Friday, 4 December");
    expect(formatFullDate("1990-05-07")).toBe("7 May 1990");
  });
});

describe("getDayParts", () => {
  it("splits off the day and shows the year only if it differs", () => {
    expect(getDayParts("2026-12-05", "2026-12-04")).toEqual({
      day: "5",
      weekday: "Saturday",
      month: "December",
      rest: "Sat, Dec",
    });
    expect(getDayParts("2027-01-01", "2026-12-24")).toEqual({
      day: "1",
      weekday: "Friday",
      month: "January 2027",
      rest: "Fri, Jan 2027",
    });
  });
});

describe("toLocalDate and fromLocalDate", () => {
  it("name the same day in the local time zone", () => {
    const date = toLocalDate("2026-03-05");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 2, 5,
    ]);
    // Days on which clocks change, too.
    for (const day of ["2026-03-29", "2026-10-25", "2000-01-01"]) {
      expect(fromLocalDate(toLocalDate(day))).toBe(day);
    }
  });
});

describe("isTomorrow", () => {
  it("compares calendar days across months and years", () => {
    expect(isTomorrow("2027-01-01", "2026-12-31")).toBe(true);
    expect(isTomorrow("2026-12-31", "2026-12-31")).toBe(false);
    expect(isTomorrow("2027-01-02", "2026-12-31")).toBe(false);
  });
});
