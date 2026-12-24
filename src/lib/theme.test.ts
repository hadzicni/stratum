import { describe, expect, it } from "vitest";

import { getToggledTheme } from "./theme";

describe("getToggledTheme", () => {
  it.each([
    ["light", "light", "dark"],
    ["dark", "light", "system"],
    ["dark", "dark", "light"],
    ["light", "dark", "system"],
  ])("switches from %s on a %s system to %s", (current, system, expected) => {
    expect(getToggledTheme(current, system)).toBe(expected);
  });
});
