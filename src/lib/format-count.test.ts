import { expect, it } from "vitest";

import { formatCount } from "./format-count";

it("writes how many there are", () => {
  expect(formatCount(0, "page")).toBe("0 pages");
  expect(formatCount(1, "page")).toBe("1 page");
  expect(formatCount(12345, "account")).toBe("12,345 accounts");
});
