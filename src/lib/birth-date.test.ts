import { expect, it } from "vitest";

import { formatBirthDate, parseBirthDate } from "./birth-date";

const TODAY = "2026-12-24";

it.each(["1900-01-01", "1988-02-29", "1999-12-31", TODAY])(
  "accepts %s",
  (value) => {
    expect(parseBirthDate(value, TODAY)).toBe(value);
  },
);

it.each([
  "",
  "1899-12-31",
  "0199-05-17",
  "1990-02-30",
  "2026-12-25",
  "1990-05-17T00:00:00Z",
  null,
  undefined,
  19900517,
])("refuses %j", (value) => {
  expect(parseBirthDate(value, TODAY)).toBeNull();
});

it("always says the year", () => {
  expect(formatBirthDate("1990-05-17")).toBe("May 17, 1990");
  expect(formatBirthDate(TODAY)).toBe("December 24, 2026");
});
