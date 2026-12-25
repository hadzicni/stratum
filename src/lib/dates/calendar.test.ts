import { describe, expect, it } from "vitest";

import { isCalendar } from "@/lib/dates/calendar";

describe("isCalendar", () => {
  it.each(["/week", "/week/review", "/month", "/year"])("finds %s", (path) => {
    expect(isCalendar(path)).toBe(true);
  });

  it.each([undefined, "/", "/board", "/weekly", "/lists/week"])(
    "leaves out %s",
    (path) => {
      expect(isCalendar(path)).toBe(false);
    },
  );
});
