import { expect, it } from "vitest";

import { createRateLimit } from "./rate-limit";

it("counts for each one, and starts again after a while", () => {
  const isAllowed = createRateLimit(2, 1000);
  expect([1, 2, 3].map((now) => isAllowed("a", now))).toEqual([
    true,
    true,
    false,
  ]);
  expect(isAllowed("b", 4)).toBe(true);
  expect(isAllowed("a", 1000)).toBe(false);
  expect(isAllowed("a", 1001)).toBe(true);
});
