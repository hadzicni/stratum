import { describe, expect, it } from "vitest";

import { toNotes } from "@/lib/tasks/notes";
import {
  MAX_LIST_NAME_LENGTH,
  MAX_STEPS,
  parseListName,
  parseSteps,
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
    ).toEqual({
      title: "a",
      notes: null,
      dueDate: "2026-12-24",
      repeat: null,
      listId: null,
    });
  });

  it("takes the IDs of the tasks that come first", () => {
    const task = { title: "a", dueDate: null };
    const id = "b0000000-0000-4000-8000-000000000001";
    expect(parseTask(task)).not.toHaveProperty("waitsFor");
    expect(parseTask({ ...task, waitsFor: [] })).toMatchObject({
      waitsFor: [],
    });
    expect(parseTask({ ...task, waitsFor: [id] })).toMatchObject({
      waitsFor: [id],
    });
    for (const waitsFor of [null, id, ["a"], [null], Array(21).fill(id)]) {
      expect(parseTask({ ...task, waitsFor })).toHaveProperty("error");
    }
  });

  it("accepts a task without a date", () => {
    expect(parseTask({ title: "a", dueDate: null })).toMatchObject({
      dueDate: null,
    });
  });

  it("takes a time only together with a date", () => {
    const task = { title: "a", dueDate: "2026-12-24" };
    expect(parseTask({ ...task, dueTime: "14:30" })).toMatchObject({
      dueTime: "14:30",
    });
    expect(parseTask({ ...task, dueTime: null })).toMatchObject({
      dueTime: null,
    });
    // It stays as it is.
    expect(parseTask(task)).not.toHaveProperty("dueTime");
    expect(
      parseTask({ ...task, dueDate: null, dueTime: "14:30" }),
    ).toMatchObject({ dueDate: null, dueTime: null });
  });

  it("leaves out a priority that nothing was said about", () => {
    const task = { title: "a", dueDate: null };
    expect(parseTask({ ...task, priority: 3 })).toMatchObject({ priority: 3 });
    expect(parseTask({ ...task, priority: 0 })).toMatchObject({ priority: 0 });
    expect(parseTask(task)).not.toHaveProperty("priority");
  });

  it.each([
    [{ title: "a", dueDate: null, priority: 4 }, "Choose a valid priority."],
    [
      { title: "a", dueDate: null, priority: "high" },
      "Choose a valid priority.",
    ],
    [
      { title: "a", dueDate: "2026-12-24", dueTime: "2:30 PM" },
      "Choose a valid time.",
    ],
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
  it("are checked with the task", () => {
    const task = { title: "a", dueDate: null };
    const notes = toNotes("a\n\nb");
    expect(parseTask({ ...task, notes })).toMatchObject({ notes });
    expect(parseTask({ ...task, notes: "a" })).toHaveProperty("error");
  });
});

describe("files", () => {
  const id = (index: number) =>
    `a0000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
  const parseFiles = (files: unknown) =>
    parseTask({ title: "a", dueDate: null, files });

  it("has as many as there is room for, each once", () => {
    const files = Array.from({ length: 21 }, (_, index) => ({ id: id(index) }));
    expect(parseFiles(files.slice(1))).toMatchObject({
      files: files.slice(1),
    });
    expect(parseFiles(files)).toEqual({
      error: "A task has room for 20 files.",
    });
    for (const wrong of [
      null,
      "a",
      [null],
      [{ id: "a" }],
      [files[0], files[0]],
    ]) {
      expect(parseFiles(wrong)).toEqual({ error: "Choose valid files." });
    }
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
