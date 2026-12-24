import { describe, expect, it } from "vitest";

import { sortByRecent } from "./recent";

describe("sortByRecent", () => {
  it("puts what is recent first and keeps the order of the rest", () => {
    expect(
      sortByRecent(["a", "b", "c", "d"], ["d", "x", "b"], (id) => id),
    ).toEqual(["d", "b", "a", "c"]);
  });

  it("changes nothing without anything recent", () => {
    expect(sortByRecent(["b", "a"], [], (id) => id)).toEqual(["b", "a"]);
  });
});
