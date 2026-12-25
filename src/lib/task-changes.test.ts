import { describe, expect, it } from "vitest";

import { getColumns } from "./board";
import {
  describeChange,
  parseTaskIds,
  parseTasksChange,
  parseTaskStates,
  type TaskState,
} from "./task-changes";

const ID = "00000000-0000-4000-8000-000000000001";
const TODAY = "2026-12-24";

describe("parseTaskIds", () => {
  it("accepts only IDs, and not too many", () => {
    expect(parseTaskIds([ID])).toEqual([ID]);
    expect(parseTaskIds([ID, "1"])).toBeNull();
    expect(parseTaskIds("a")).toBeNull();
    expect(parseTaskIds(Array(1001).fill(ID))).toBeNull();
  });
});

describe("parseTasksChange", () => {
  it.each([
    { column: "todo" },
    { column: ID },
    { dueDate: TODAY },
    { dueDate: null },
    { listId: ID },
    { listId: null },
    { projectId: ID },
    { projectId: null },
    { priority: 3 },
    { priority: 0 },
    { deleted: true },
  ])("accepts %j", (change) => {
    expect(parseTasksChange({ ...change, userId: "x" })).toEqual(change);
  });

  it.each([
    null,
    {},
    { column: "later" },
    { dueDate: "2026-02-30" },
    { listId: "1" },
    { projectId: "1" },
    { priority: 4 },
    { priority: "high" },
    { priority: null },
    { deleted: "yes" },
  ])("rejects %j", (change) => {
    expect(parseTasksChange(change)).toBeNull();
  });
});

describe("parseTaskStates", () => {
  const state: TaskState = {
    id: ID,
    statusId: null,
    position: 3,
    completedAt: new Date(),
    dueDate: TODAY,
    dueTime: "14:30",
    repeatStart: null,
    listId: null,
    projectId: ID,
    priority: 2,
  };

  it("returns only the known fields", () => {
    expect(parseTaskStates([{ ...state, title: "x" }])).toEqual([state]);
  });

  it.each([
    { id: "1" },
    { statusId: "doing" },
    { position: 1.5 },
    { position: 1e12 },
    { completedAt: "2026-12-24" },
    { completedAt: new Date("x") },
    { dueDate: "tomorrow" },
    { dueTime: "25:00" },
    { listId: undefined },
    { projectId: "1" },
    { priority: 1.5 },
  ])("rejects %j", (change) => {
    expect(parseTaskStates([{ ...state, ...change }])).toBeNull();
  });
});

describe("describeChange", () => {
  const lists = [{ id: ID, name: "Work" }];
  const projects = [{ id: ID, name: "Move house" }];
  const columns = getColumns([{ id: ID, title: "Waiting" }]);

  it.each([
    [["a"], { column: "done" }, 'Moved "a" to "Done"'],
    [["a"], { column: ID }, 'Moved "a" to "Waiting"'],
    [["a", "b"], { dueDate: TODAY }, "Moved 2 tasks to today"],
    [["a", "b"], { dueDate: "2026-12-25" }, "Moved 2 tasks to tomorrow"],
    [["a", "b"], { dueDate: null }, "Removed the date of 2 tasks"],
    [["a", "b"], { listId: ID }, "Moved 2 tasks to Work"],
    [["a"], { listId: null }, 'Removed the list of "a"'],
    [["a"], { projectId: ID }, 'Moved "a" to Move house'],
    [["a"], { projectId: null }, 'Removed the project of "a"'],
    [["a"], { priority: 3 }, 'Gave "a" a high priority'],
    [["a", "b"], { priority: 0 }, "Removed the priority of 2 tasks"],
    [["a", "b"], { deleted: true }, "Deleted 2 tasks"],
    [[], { column: "done" }, "Nothing to change"],
  ] as const)("describes %j %j", (titles, change, expected) => {
    expect(
      describeChange([...titles], change, {
        today: TODAY,
        lists,
        projects,
        columns,
      }),
    ).toBe(expected);
  });
});
