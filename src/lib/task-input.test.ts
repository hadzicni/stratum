import { describe, expect, it } from "vitest";

import {
  isId,
  MAX_LIST_NAME_LENGTH,
  parseListName,
  parseTask,
} from "./task-input";

describe("parseListName", () => {
  it("trims the name", () => {
    expect(parseListName("  Home ")).toEqual({ text: "Home" });
  });

  it.each(["", "   ", null, undefined, 42])("rejects %j as empty", (value) => {
    expect(parseListName(value)).toEqual({ error: "Enter a name." });
  });

  it("limits the length, counting an emoji as one character", () => {
    expect(parseListName("🙂".repeat(MAX_LIST_NAME_LENGTH))).toHaveProperty(
      "text",
    );
    expect(parseListName("a".repeat(MAX_LIST_NAME_LENGTH + 1))).toHaveProperty(
      "error",
    );
  });

  it("rejects null bytes, which PostgreSQL cannot store", () => {
    expect(parseListName("a\0b")).toHaveProperty("error");
  });
});

describe("parseTask", () => {
  it("returns only the validated fields", () => {
    expect(
      parseTask({ title: " a ", dueDate: "2026-12-24", userId: "x" }),
    ).toEqual({ title: "a", dueDate: "2026-12-24", listId: null });
  });

  it.each([
    [{ title: "a", dueDate: "2026-02-30" }, "Enter a valid due date."],
    [{ title: "a" }, "Enter a valid due date."],
    [{ title: "", dueDate: "2026-12-24" }, "Enter a task."],
    [
      { title: "a", dueDate: "2026-12-24", listId: "1" },
      "Choose a valid list.",
    ],
    [null, "Enter a task."],
    ["text", "Enter a task."],
  ])("rejects %j", (input, error) => {
    expect(parseTask(input)).toEqual({ error });
  });
});

describe("isId", () => {
  it("accepts UUIDs only", () => {
    expect(isId("3f2b8c1e-9d4a-4e6f-8a7b-1c2d3e4f5a6b")).toBe(true);
    expect(isId("1")).toBe(false);
    expect(isId(null)).toBe(false);
  });
});
