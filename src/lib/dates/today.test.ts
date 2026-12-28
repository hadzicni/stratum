import { describe, expect, it } from "vitest";

import { formatTime, resolveTimeZone, toDateString, writeTime } from "./today";

describe("resolveTimeZone", () => {
  it("keeps a valid time zone", () => {
    expect(resolveTimeZone("Europe/Zurich")).toBe("Europe/Zurich");
  });

  it.each([undefined, "", "Not/AZone", "'; drop table tasks; --"])(
    "falls back to UTC for %j",
    (value) => {
      expect(resolveTimeZone(value)).toBe("UTC");
    },
  );
});

describe("toDateString", () => {
  it("uses the calendar day of the time zone, not of UTC", () => {
    const instant = new Date("2026-12-23T23:30:00Z");
    expect(toDateString(instant, "UTC")).toBe("2026-12-23");
    expect(toDateString(instant, "Europe/Zurich")).toBe("2026-12-24");
    expect(toDateString(instant, "America/New_York")).toBe("2026-12-23");
  });

  it("pads months and days", () => {
    expect(toDateString(new Date("2027-01-05T12:00:00Z"), "UTC")).toBe(
      "2027-01-05",
    );
  });
});

it("formats a time in the time zone", () => {
  const instant = new Date("2026-12-24T18:16:00Z");
  expect(formatTime(instant, "Europe/Zurich", "24h")).toBe("19:16");
  expect(formatTime(instant, "Asia/Tokyo", "12h")).toBe("3:16 AM");
  expect(formatTime(new Date("2026-12-24T00:05:00Z"), "UTC", "24h")).toBe(
    "00:05",
  );
});

it.each([
  ["00:05", "12:05 AM"],
  ["09:00", "9:00 AM"],
  ["12:00", "12:00 PM"],
  ["23:59", "11:59 PM"],
])("writes %s for a clock of twelve hours", (time, expected) => {
  expect(writeTime(time, "12h")).toBe(expected);
  expect(writeTime(time, "24h")).toBe(time);
});
