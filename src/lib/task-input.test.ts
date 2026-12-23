import { describe, expect, it } from "vitest";

import { isTaskId, MAX_TITLE_LENGTH, parseTitle } from "./task-input";

describe("parseTitle", () => {
  it("trims the title", () => {
    expect(parseTitle("  Buy milk ")).toEqual({ title: "Buy milk" });
  });

  it.each(["", "   ", null, undefined, 42])("rejects %j as empty", (value) => {
    expect(parseTitle(value)).toEqual({ error: "Enter a task." });
  });

  it("limits the length, counting an emoji as one character", () => {
    expect(parseTitle("🙂".repeat(MAX_TITLE_LENGTH))).toHaveProperty("title");
    expect(parseTitle("a".repeat(MAX_TITLE_LENGTH + 1))).toHaveProperty(
      "error",
    );
  });

  it("rejects null bytes, which PostgreSQL cannot store", () => {
    expect(parseTitle("a\0b")).toHaveProperty("error");
  });
});

describe("isTaskId", () => {
  it("accepts UUIDs only", () => {
    expect(isTaskId("3f2b8c1e-9d4a-4e6f-8a7b-1c2d3e4f5a6b")).toBe(true);
    expect(isTaskId("1")).toBe(false);
    expect(isTaskId(null)).toBe(false);
  });
});
