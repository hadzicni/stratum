import { describe, expect, it } from "vitest";

import { isId } from "@/lib/id";

describe("isId", () => {
  it("accepts UUIDs only", () => {
    expect(isId("3f2b8c1e-9d4a-4e6f-8a7b-1c2d3e4f5a6b")).toBe(true);
    expect(isId("1")).toBe(false);
    expect(isId(null)).toBe(false);
  });
});
