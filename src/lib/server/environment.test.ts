import { expect, it } from "vitest";

import { findMissing } from "@/lib/server/environment";

it("finds the variables that are missing or empty", () => {
  const all = {
    DATABASE_URL: "postgresql://db/stratum",
    BETTER_AUTH_URL: "https://example.com",
    BETTER_AUTH_SECRET: "x",
  };
  expect(findMissing(all)).toEqual([]);
  expect(findMissing({ ...all, BETTER_AUTH_SECRET: " " })).toEqual([
    "BETTER_AUTH_SECRET",
  ]);
  expect(findMissing({})).toHaveLength(3);
});
