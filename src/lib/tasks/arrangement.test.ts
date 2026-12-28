import { describe, expect, it } from "vitest";

import {
  arrangeTasks,
  isArranged,
  limitArrangement,
  type Arrangement,
} from "./arrangement";
import type { Priority } from "./priority";

// A Thursday.
const TODAY = "2026-12-24";
const context = {
  today: TODAY,
  firstDay: 1 as const,
  lists: [
    { id: "home", name: "Home" },
    { id: "work", name: "Work" },
  ],
  projects: [{ id: "move", name: "Move house" }],
};

const task = (
  title: string,
  values: {
    dueDate?: string;
    dueTime?: string;
    priority?: Priority;
    listId?: string;
    projectId?: string;
  } = {},
) => ({
  title,
  dueDate: null,
  dueTime: null,
  priority: 0 as Priority,
  listId: null,
  projectId: null,
  ...values,
});

const arrange = (
  tasks: ReturnType<typeof task>[],
  arrangement: Partial<Arrangement>,
) =>
  arrangeTasks(
    tasks,
    { sort: "none", group: "none", ...arrangement },
    context,
  ).map(({ title, tasks }) => [title, ...tasks.map(({ title }) => title)]);

it("leaves the order of the user alone", () => {
  expect(arrange([task("b"), task("a")], {})).toEqual([[undefined, "b", "a"]]);
  expect(isArranged({ sort: "none", group: "none" })).toBe(false);
  expect(isArranged({ sort: "none", group: "list" })).toBe(true);
});

it("leaves out what is the same for all tasks", () => {
  expect(limitArrangement({ sort: "list", group: "date" }, ["list"])).toEqual({
    sort: "none",
    group: "date",
  });
});

describe("sorting", () => {
  it("sorts by date and time, with those without one at the end", () => {
    const tasks = [
      task("someday"),
      task("today", { dueDate: TODAY }),
      task("late", { dueDate: "2026-12-20" }),
      task("at ten", { dueDate: TODAY, dueTime: "10:00" }),
      task("also today", { dueDate: TODAY }),
    ];
    expect(arrange(tasks, { sort: "date" })).toEqual([
      [undefined, "late", "at ten", "today", "also today", "someday"],
    ]);
  });

  it("sorts by priority, and by the order of the lists", () => {
    const tasks = [
      task("a", { listId: "work" }),
      task("b", { priority: 1, listId: "gone" }),
      task("c", { priority: 3, listId: "home" }),
      task("d", { priority: 1, listId: "home" }),
    ];
    expect(arrange(tasks, { sort: "priority" })).toEqual([
      [undefined, "c", "b", "d", "a"],
    ]);
    expect(arrange(tasks, { sort: "list" })).toEqual([
      [undefined, "c", "d", "a", "b"],
    ]);
  });
});

describe("grouping", () => {
  it("groups by when something is due, without empty groups", () => {
    const tasks = [
      task("someday"),
      task("in March", { dueDate: "2027-03-01" }),
      task("on Sunday", { dueDate: "2026-12-27" }),
      task("on Monday", { dueDate: "2026-12-28" }),
      task("today", { dueDate: TODAY }),
      task("yesterday", { dueDate: "2026-12-23" }),
      task("on Friday", { dueDate: "2026-12-25" }),
    ];
    expect(arrange(tasks, { group: "date" })).toEqual([
      ["Overdue", "yesterday"],
      ["Today", "today"],
      ["Tomorrow", "on Friday"],
      ["This week", "on Sunday"],
      ["Next week", "on Monday"],
      ["Later", "in March"],
      ["No date", "someday"],
    ]);
  });

  it("sorts inside of the groups", () => {
    const tasks = [
      task("a", { projectId: "move" }),
      task("b", { priority: 2 }),
      task("c", { projectId: "move", priority: 3 }),
    ];
    expect(arrange(tasks, { group: "project", sort: "priority" })).toEqual([
      ["Move house", "c", "a"],
      ["No project", "b"],
    ]);
    expect(arrange(tasks, { group: "priority" })).toEqual([
      ["High priority", "c"],
      ["Medium priority", "b"],
      ["No priority", "a"],
    ]);
  });
});
