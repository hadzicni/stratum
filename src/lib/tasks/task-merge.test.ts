import { describe, expect, it } from "vitest";

import { toNotes } from "@/lib/tasks/notes";
import {
  describeConflict,
  findConflicts,
  getChanges,
  type TaskFields,
} from "@/lib/tasks/task-merge";

const fields: TaskFields = {
  title: "Paint",
  notes: null,
  files: [],
  steps: [{ id: "1", title: "Buy paint", done: false }],
  dueDate: "2026-12-24",
  dueTime: null,
  repeat: null,
  priority: 0,
  listId: null,
  projectId: null,
};

describe("getChanges", () => {
  it("returns only what differs", () => {
    expect(getChanges(fields, { ...fields })).toEqual({});
    expect(
      getChanges(fields, { ...fields, notes: toNotes("White"), dueDate: null }),
    ).toEqual({ notes: toNotes("White"), dueDate: null });
  });

  it("compares steps by what is in them", () => {
    const steps = [{ done: false, title: "Buy paint", id: "1" }];
    expect(getChanges(fields, { ...fields, steps })).toEqual({});
    steps[0].done = true;
    expect(getChanges(fields, { ...fields, steps })).toEqual({ steps });
  });
});

describe("findConflicts", () => {
  const now = { ...fields, notes: toNotes("Blue"), priority: 3 as const };

  it("names what changed since, but only of what is about to change", () => {
    expect(
      findConflicts(now, { notes: toNotes("White") }, { notes: null }),
    ).toEqual(["notes"]);
    expect(findConflicts(now, { title: "x" }, { title: "Paint" })).toEqual([]);
  });

  it("is fine with the same change on both sides", () => {
    expect(
      findConflicts(now, { notes: toNotes("Blue") }, { notes: null }),
    ).toEqual([]);
  });
});

describe("describeConflict", () => {
  it("names all of them", () => {
    expect(describeConflict(["title", "notes"])).toBe(
      "Changed somewhere else in the meantime: title and notes. Save again to replace that with yours, or cancel to keep it.",
    );
  });
});
