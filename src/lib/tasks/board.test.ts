import { describe, expect, it } from "vitest";

import {
  applyBoardChange,
  countDue,
  getColumn,
  getColumns,
  getNeighbor,
  getNextCard,
  getPlaceAfter,
  getRange,
  getStep,
  insertBefore,
  isDayFinished,
  isInProgress,
  moveBefore,
  moveColumn,
  parseBoardMove,
} from "./board";

const TODAY = "2026-12-24";
const DOING = "d0000000-0000-4000-8000-000000000001";

import type { TasksChange } from "./task-changes";

describe("parseBoardMove", () => {
  const id = "3f2b8c1e-9d4a-4e6f-8a7b-1c2d3e4f5a6b";
  const move = { id, column: DOING, beforeId: null };

  it("keeps only the known fields", () => {
    expect(parseBoardMove({ ...move, userId: "x" })).toEqual(move);
    expect(parseBoardMove({ ...move, beforeId: id })).toEqual({
      ...move,
      beforeId: id,
    });
  });

  it.each([
    [null],
    [{ ...move, id: "1" }],
    [{ ...move, column: "later" }],
    [{ ...move, beforeId: "1" }],
    [{ ...move, beforeId: 1 }],
  ])("rejects %j", (input) => {
    expect(parseBoardMove(input)).toBeNull();
  });
});

describe("getColumns", () => {
  it("puts the statuses between the ends", () => {
    const columns = getColumns([{ id: DOING, title: "Doing" }]);
    expect(columns.map(({ title }) => title)).toEqual([
      "To do",
      "Doing",
      "Done",
    ]);
    expect(columns.map(({ id }) => isInProgress(id))).toEqual([
      false,
      true,
      false,
    ]);
  });
});

describe("own columns", () => {
  const columns = getColumns(
    ["a", "b", "c"].map((id) => ({ id, title: id })),
    { todo: { title: "Backlog" }, done: { title: null } },
  );
  const move = (id: string, beforeId: string | null) =>
    moveColumn(columns, { id, beforeId })
      .map(({ id }) => id)
      .join(" ");

  it("can have other names at the ends", () => {
    expect(columns.map(({ title }) => title)).toEqual([
      "Backlog",
      "a",
      "b",
      "c",
      "Done",
    ]);
  });

  it("move, but never past the ends", () => {
    expect(move("c", "a")).toBe("todo c a b done");
    expect(move("a", null)).toBe("todo b c a done");
    // Someone else removed that one in the meantime.
    expect(move("a", "gone")).toBe("todo b c a done");
    expect(move("todo", null)).toBe("todo a b c done");
    expect(move("gone", null)).toBe("todo a b c done");
  });

  it("find the place next to them", () => {
    expect(columns.map(({ id }) => getPlaceAfter(columns, id))).toEqual([
      "a",
      "b",
      "c",
      null,
      null,
    ]);
  });
});

describe("insertBefore", () => {
  it.each([
    ["c", "a", ["c", "a", "b"]],
    ["a", "c", ["b", "a", "c"]],
    ["a", null, ["b", "c", "a"]],
    ["c", undefined, ["c", "a", "b"]],
    ["new", "b", ["a", "new", "b", "c"]],
    // Someone else removed that one in the meantime.
    ["a", "gone", ["b", "c", "a"]],
  ])("puts %s before %s", (id, beforeId, expected) => {
    expect(insertBefore(["a", "b", "c"], id, beforeId)).toEqual(expected);
  });
});

describe("applyBoardChange", () => {
  const task = (id: string, statusId: string | null = null) => ({
    id,
    statusId,
    completedAt: null as Date | null,
    completedOn: null as string | null,
    dueDate: null as string | null,
    listId: null as string | null,
    repeat: null as string | null,
  });
  const tasks = [task("a"), task("b", DOING), task("c")];
  const show = (tasks: ReturnType<typeof task>[]) =>
    tasks.map(
      (task) => `${task.id} ${getColumn(task).replace(DOING, "doing")}`,
    );

  it("moves between columns and within one", () => {
    const doing = { id: "a", column: DOING, beforeId: "b" };
    expect(show(applyBoardChange(tasks, { ...doing, today: TODAY }))).toEqual([
      "a doing",
      "b doing",
      "c todo",
    ]);
    const up = { id: "c", column: "todo", beforeId: "a" };
    expect(show(applyBoardChange(tasks, { ...up, today: TODAY }))).toEqual([
      "c todo",
      "a todo",
      "b doing",
    ]);
  });

  it("completes and reopens", () => {
    const done = applyBoardChange(tasks, {
      id: "b",
      column: "done",
      beforeId: null,
      today: TODAY,
    });
    expect(done[0]).toMatchObject({ id: "b", completedOn: TODAY });
    expect(getColumn(done[0])).toBe("done");
    const open = applyBoardChange(done, {
      id: "b",
      column: "todo",
      beforeId: null,
      today: TODAY,
    });
    expect(show(open)).toEqual(["a todo", "c todo", "b todo"]);
    expect(open[2].completedOn).toBeNull();
  });

  it("gives a reopened task back the status it had", () => {
    const [done] = applyBoardChange(tasks, {
      id: "b",
      column: "done",
      today: TODAY,
    });
    expect(getColumn({ ...done, completedAt: null })).toBe(DOING);
  });

  it("deletes", () => {
    expect(show(applyBoardChange(tasks, { id: "a", deleted: true }))).toEqual([
      "b doing",
      "c todo",
    ]);
  });

  it("changes several at once", () => {
    const change = (change: TasksChange, from = tasks) =>
      applyBoardChange(from, { ids: ["a", "c"], change, today: TODAY });
    expect(show(change({ column: DOING }))).toEqual([
      "a doing",
      "c doing",
      "b doing",
    ]);
    // The one that is there already keeps its place.
    expect(show(change({ column: "todo" }))).toEqual(show(tasks));
    expect(show(change({ deleted: true }))).toEqual(["b doing"]);
    expect(change({ listId: "l" }).map(({ listId }) => listId)).toEqual([
      "l",
      null,
      "l",
    ]);
    const daily = tasks.map((task) =>
      task.id === "a" ? { ...task, dueDate: TODAY, repeat: "daily" } : task,
    );
    expect(change({ dueDate: null }, daily)).toEqual(daily);
  });
});

describe("getRange", () => {
  it("goes in both directions", () => {
    expect(getRange(["a", "b", "c", "d"], "b", "d")).toEqual(["b", "c", "d"]);
    expect(getRange(["a", "b", "c", "d"], "c", "a")).toEqual(["a", "b", "c"]);
    // The first one is in another column.
    expect(getRange(["a", "b"], "x", "b")).toEqual(["b"]);
  });
});

describe("isDayFinished", () => {
  it("needs something done and nothing left", () => {
    expect(isDayFinished({ due: 0, overdue: 0, done: 2 })).toBe(true);
    expect(isDayFinished({ due: 0, overdue: 0, done: 0 })).toBe(false);
    expect(isDayFinished({ due: 1, overdue: 0, done: 2 })).toBe(false);
    expect(isDayFinished({ due: 0, overdue: 1, done: 2 })).toBe(false);
  });
});

describe("countDue", () => {
  const task = (dueDate: string | null, completedOn: string | null = null) => ({
    id: "1",
    statusId: null,
    dueDate,
    completedOn,
    completedAt: completedOn ? new Date(`${completedOn}T12:00:00Z`) : null,
  });

  it("counts open tasks of today and before, and those done today", () => {
    const tasks = [
      task(TODAY),
      task("2026-12-23"),
      task("2026-12-01"),
      task("2026-12-25"),
      task(null),
      task("2026-12-20", TODAY),
      task(TODAY, "2026-12-23"),
    ];
    expect(countDue(tasks, TODAY)).toEqual({ due: 1, overdue: 2, done: 1 });
  });

  it("is zero without tasks", () => {
    expect(countDue([], TODAY)).toEqual({ due: 0, overdue: 0, done: 0 });
  });
});

describe("getNeighbor", () => {
  it("is the next one, or the last one at the end", () => {
    expect(getNeighbor(["a", "b", "c"], "b")).toBe("c");
    expect(getNeighbor(["a", "b", "c"], "c")).toBe("b");
  });

  it("is missing when nothing is left", () => {
    expect(getNeighbor(["a"], "a")).toBeUndefined();
    expect(getNeighbor([], "a")).toBeUndefined();
  });
});

describe("getStep", () => {
  const ids = ["a", "b", "c"];

  it("moves by one place and stops at the ends", () => {
    expect(getStep(ids, "b", "up")).toEqual({ beforeId: "a" });
    expect(getStep(ids, "a", "down")).toEqual({ beforeId: "c" });
    expect(getStep(ids, "b", "down")).toEqual({ beforeId: null });
    expect(getStep(ids, "a", "up")).toBeUndefined();
    expect(getStep(ids, "c", "down")).toBeUndefined();
  });
});

describe("getNextCard", () => {
  const card = (id: string, middle: number) => ({ id, middle });
  const columns = [
    [card("a", 20), card("b", 60), card("c", 100)],
    [],
    [card("x", 40), card("y", 90)],
  ];

  it("stays inside of a column", () => {
    expect(getNextCard(columns, "a", "ArrowDown")).toBe("b");
    expect(getNextCard(columns, "b", "ArrowUp")).toBe("a");
    expect(getNextCard(columns, "a", "ArrowUp")).toBeUndefined();
    expect(getNextCard(columns, "c", "ArrowDown")).toBeUndefined();
  });

  it("goes to the nearest card at the side, past an empty column", () => {
    expect(getNextCard(columns, "a", "ArrowRight")).toBe("x");
    expect(getNextCard(columns, "c", "ArrowRight")).toBe("y");
    expect(getNextCard(columns, "x", "ArrowLeft")).toBe("a");
    expect(getNextCard(columns, "a", "ArrowLeft")).toBeUndefined();
  });

  it("knows no way from a card that is gone", () => {
    expect(getNextCard(columns, "z", "ArrowDown")).toBeUndefined();
  });
});

describe("moveBefore", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const order = (id: string, beforeId: string | null) =>
    moveBefore(items, id, beforeId)
      .map(({ id }) => id)
      .join("");

  it("puts an item before another one, or at the end", () => {
    expect(order("c", "a")).toBe("cab");
    expect(order("a", "c")).toBe("bac");
    expect(order("a", null)).toBe("bca");
  });

  it("keeps the items themselves", () => {
    expect(moveBefore(items, "a", null)[2]).toBe(items[0]);
  });

  it("changes nothing for an item that is gone", () => {
    expect(order("x", "a")).toBe("abc");
  });
});
