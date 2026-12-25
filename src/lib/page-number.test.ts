import { expect, it } from "vitest";

import { parsePageNumber } from "./page-number";

it("reads the number of a page", () => {
  expect(parsePageNumber("3")).toBe(3);
  expect(parsePageNumber("1e300")).toBe(1e6);
  for (const value of [undefined, "", "0", "-1", "1.5", "x", ["1", "2"]]) {
    expect(parsePageNumber(value)).toBe(1);
  }
});
