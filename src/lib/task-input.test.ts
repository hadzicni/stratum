import { describe, expect, it } from "vitest";

import {
  isId,
  MAX_LIST_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_STEPS,
  parseListName,
  parseSteps,
  parseTask,
  parseTaskMoves,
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
    ).toEqual({
      title: "a",
      notes: "",
      dueDate: "2026-12-24",
      repeat: null,
      listId: null,
    });
  });

  it("accepts a task without a date", () => {
    expect(parseTask({ title: "a", dueDate: null })).toMatchObject({
      dueDate: null,
    });
  });

  it.each([
    [
      { title: "a", dueDate: null, repeat: "weekly" },
      "A repeating task needs a due date.",
    ],
    [{ title: "a", dueDate: "" }, "Enter a valid due date."],
    [{ title: "a", dueDate: "2026-02-30" }, "Enter a valid due date."],
    [{ title: "a" }, "Enter a valid due date."],
    [{ title: "", dueDate: "2026-12-24" }, "Enter a task."],
    [
      { title: "a", dueDate: "2026-12-24", listId: "1" },
      "Choose a valid list.",
    ],
    [
      { title: "a", dueDate: "2026-12-24", repeat: "hourly" },
      "Choose a valid repetition.",
    ],
    [null, "Enter a task."],
    ["text", "Enter a task."],
  ])("rejects %j", (input, error) => {
    expect(parseTask(input)).toEqual({ error });
  });
});

describe("notes", () => {
  const parseNotes = (notes: string) =>
    parseTask({ title: "a", dueDate: "2026-12-24", notes });

  it("keeps line breaks and trims the ends", () => {
    expect(parseNotes(" a\n\nb \n")).toMatchObject({ notes: "a\n\nb" });
  });

  it("limits the length", () => {
    expect(parseNotes("a".repeat(MAX_NOTES_LENGTH))).toHaveProperty("notes");
    expect(parseNotes("a".repeat(MAX_NOTES_LENGTH + 1))).toHaveProperty(
      "error",
    );
  });
});

describe("parseTaskMoves", () => {
  const move = {
    id: "3f2b8c1e-9d4a-4e6f-8a7b-1c2d3e4f5a6b",
    dueDate: "2026-12-24",
  };

  it("keeps only the ID and the date", () => {
    expect(parseTaskMoves([{ ...move, title: "a" }])).toEqual([move]);
    const undated = { ...move, dueDate: null };
    expect(parseTaskMoves([undated])).toEqual([undated]);
  });

  it.each([
    [null],
    ["text"],
    [[null]],
    [[{ ...move, id: "1" }]],
    [[{ id: move.id }]],
    [[move, { ...move, dueDate: "2026-02-30" }]],
    [Array(1001).fill(move)],
  ])("rejects anything else", (input) => {
    expect(parseTaskMoves(input)).toBeNull();
  });
});

describe("isId", () => {
  it("accepts UUIDs only", () => {
    expect(isId("3f2b8c1e-9d4a-4e6f-8a7b-1c2d3e4f5a6b")).toBe(true);
    expect(isId("1")).toBe(false);
    expect(isId(null)).toBe(false);
  });
});

describe("parseSteps", () => {
  const id = (index: number) =>
    `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

  it("returns only the validated fields, without empty steps", () => {
    expect(
      parseSteps([
        { id: id(1), title: " a ", done: true, userId: "x" },
        { id: id(2), title: "  ", done: false },
      ]),
    ).toEqual([{ id: id(1), title: "a", done: true }]);
  });

  it.each([
    "a",
    null,
    [null],
    [{ id: "1", title: "a", done: false }],
    [{ id: id(1), title: "a", done: "yes" }],
    [
      { id: id(1), title: "a", done: false },
      { id: id(1), title: "b", done: false },
    ],
    [{ id: id(1), title: "a".repeat(201), done: false }],
  ])("rejects %j", (steps) => {
    expect(parseSteps(steps)).toHaveProperty("error");
    expect(
      parseTask({ title: "a", dueDate: null, steps: steps }),
    ).toHaveProperty("error");
  });

  it("limits their number", () => {
    const steps = Array.from({ length: MAX_STEPS + 1 }, (_, index) => ({
      id: id(index),
      title: "a",
      done: false,
    }));
    expect(parseSteps(steps.slice(1))).toHaveLength(MAX_STEPS);
    expect(parseSteps(steps)).toHaveProperty("error");
  });

  it("leaves the steps of a task out if they were not sent", () => {
    expect(parseTask({ title: "a", dueDate: null })).not.toHaveProperty(
      "steps",
    );
  });
});
