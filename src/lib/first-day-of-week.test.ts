import { describe, expect, it } from "vitest";

import { getFirstDayOfWeek } from "./first-day-of-week";

describe("getFirstDayOfWeek", () => {
  it.each([
    ["de-CH", 1],
    ["en-US", 0],
    ["ar-EG", 6],
  ])("knows the week of %s", (language, day) => {
    expect(getFirstDayOfWeek(language)).toBe(day);
  });
});
