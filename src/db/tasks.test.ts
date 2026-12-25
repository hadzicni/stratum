import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { getDb } from "./index";
import { addDays, applyMoves } from "@/lib/dates/week";
import { NONE } from "@/lib/tasks/board-filter";
import type { Priority } from "@/lib/tasks/priority";
import type { TaskInput } from "@/lib/tasks/task-input";

import { createList, deleteList, listLists, renameList } from "./lists";
import { statuses, tasks, user } from "./schema";
import {
  changeTasks,
  completeTask,
  countTasksAfter,
  countTasksByDay,
  countCompletedByDay,
  createTask,
  deleteTasks,
  duplicateTask,
  listBoardTasks,
  listAllTasks,
  listCompletedTasks,
  listCompletedTasksOfDays,
  listOpenTasksUntil,
  listTasksOfDays,
  moveTasks,
  placeTask,
  reopenTask,
  restoreTask,
  restoreTasks,
  searchTasks,
  setStepDone,
  updateTask,
} from "./tasks";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";
const DOING = "d0000000-0000-4000-8000-000000000001";

let userId: string;
let otherUserId: string;

const input = (values: Partial<TaskInput>): TaskInput => ({
  title: "a",
  notes: "",
  dueDate: TODAY,
  repeat: null,
  listId: null,
  ...values,
});

const addTask = (
  title: string,
  dueDate: string | null,
  listId: string | null = null,
) => createTask(userId, input({ title, dueDate, listId }));

// The open tasks up to a day, and those completed on it.
const listTodayTasks = (userId: string, today: string, timeZone: string) =>
  listTasksOfDays(userId, { from: today, to: today }, today, timeZone);

const listUpcomingTasks = (userId: string, today: string) =>
  listTasksOfDays(
    userId,
    { from: addDays(today, 1), to: "9999-12-31" },
    today,
    ZURICH,
  );

const listTitles = async (timeZone = ZURICH) =>
  (await listTodayTasks(userId, TODAY, timeZone)).map((task) => task.title);

// What gets completed is completed now, which has to be on `TODAY`.
beforeAll(() => {
  vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
});

beforeEach(async () => {
  // Also deletes the tasks of all users.
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { firstName: "User", lastName: "Name", email: "user@example.com" },
      { firstName: "Other", lastName: "Name", email: "other@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
  await getDb()
    .insert(statuses)
    .values({ id: DOING, userId, title: "Doing", position: 1 });
});

afterAll(async () => {
  vi.useRealTimers();
  await getDb().$client.end();
});

describe("listTasksOfDays", () => {
  it("includes earlier open tasks if today is one of the days", async () => {
    await addTask("tomorrow", "2026-12-25");
    await addTask("today", TODAY);
    await addTask("overdue", "2026-12-20");
    expect(await listTitles()).toEqual(["overdue", "today"]);
  });

  it("keeps tasks completed today at the end and hides older ones", async () => {
    await getDb()
      .insert(tasks)
      .values([
        {
          userId,
          title: "done today",
          dueDate: "2026-12-20",
          completedAt: new Date("2026-12-24T09:00:00Z"),
        },
        {
          userId,
          title: "done yesterday",
          dueDate: TODAY,
          completedAt: new Date("2026-12-23T09:00:00Z"),
        },
      ]);
    await addTask("open", TODAY);
    expect(await listTitles()).toEqual(["open", "done today"]);
  });

  it("assigns the completion day in the given time zone", async () => {
    await getDb()
      .insert(tasks)
      .values({
        userId,
        title: "done after midnight",
        dueDate: TODAY,
        completedAt: new Date("2026-12-23T23:30:00Z"),
      });
    expect(await listTitles(ZURICH)).toEqual(["done after midnight"]);
    expect(await listTitles("UTC")).toEqual([]);
  });
});

describe("listTasksOfDays in another week", () => {
  const list = async (from: string, to: string) =>
    (await listTasksOfDays(userId, { from, to }, TODAY, ZURICH)).map(
      ({ title, completedOn }) => [title, completedOn],
    );

  it("includes only what was due or completed on these days", async () => {
    await addTask("next week", "2026-12-31");
    await addTask("after next week", "2027-01-04");
    await addTask("today", TODAY);
    await addTask("last week", "2026-12-18");
    await addTask("long ago", "2026-12-01");
    await getDb()
      .insert(tasks)
      .values({
        userId,
        title: "done last week",
        dueDate: "2026-12-31",
        completedAt: new Date("2026-12-20T22:30:00Z"),
      });

    expect(await list("2026-12-28", "2027-01-03")).toEqual([
      ["next week", null],
    ]);
    expect(await list("2026-12-14", "2026-12-20")).toEqual([
      ["last week", null],
      ["done last week", "2026-12-20"],
    ]);
  });
});

describe("countTasksByDay", () => {
  const YEAR = { from: "2026-01-01", to: "2026-12-31" };

  it("counts what is open and done on each day", async () => {
    await addTask("today", TODAY);
    await addTask("last week", "2026-12-18");
    await addTask("also last week", "2026-12-18");
    await addTask("last year", "2025-12-18");
    await addTask("next year", "2027-01-01");
    await addTask("someday", null);
    await getDb()
      .insert(tasks)
      .values([
        {
          userId,
          title: "done after midnight",
          dueDate: "2026-12-31",
          completedAt: new Date("2026-12-17T23:30:00Z"),
        },
        {
          userId,
          title: "done last year",
          dueDate: TODAY,
          completedAt: new Date("2025-12-17T12:00:00Z"),
        },
        { userId, title: "done without a date", completedAt: new Date() },
        {
          userId,
          title: "in the trash",
          dueDate: TODAY,
          deletedAt: new Date(),
        },
      ]);

    expect(await countTasksByDay(userId, YEAR, TODAY, ZURICH)).toEqual(
      new Map([
        ["2026-12-18", { open: 2, done: 1 }],
        // With what is left over from last year.
        [TODAY, { open: 2, done: 0 }],
      ]),
    );
    expect(
      await countTasksByDay(
        userId,
        { from: "2025-01-01", to: "2025-12-31" },
        TODAY,
        ZURICH,
      ),
    ).toEqual(
      new Map([
        ["2025-12-18", { open: 1, done: 0 }],
        ["2025-12-17", { open: 0, done: 1 }],
      ]),
    );
  });

  it("leaves out the tasks of others", async () => {
    await createTask(otherUserId, input({}));
    expect(await countTasksByDay(userId, YEAR, TODAY, ZURICH)).toEqual(
      new Map(),
    );
  });
});

describe("countTasksAfter", () => {
  it("counts open tasks and finds the first date", async () => {
    expect(await countTasksAfter(userId, TODAY)).toEqual({
      count: 0,
      next: null,
    });
    await addTask("today", TODAY);
    await addTask("later", "2027-01-04");
    await addTask("next", "2026-12-28");
    await createTask(otherUserId, input({ dueDate: "2026-12-25" }));
    expect(await countTasksAfter(userId, TODAY)).toEqual({
      count: 2,
      next: "2026-12-28",
    });
  });
});

describe("tasks without a date", () => {
  const listWeek = async () =>
    (
      await listTasksOfDays(
        userId,
        { from: "2026-12-21", to: "2026-12-27" },
        TODAY,
        ZURICH,
      )
    ).map(({ title }) => title);
  const listBoard = async () =>
    (await listBoardTasks(userId, {}, TODAY, ZURICH)).map(({ title }) => title);

  it("are on the board after those with a date, but not in the week", async () => {
    await addTask("someday", null);
    await addTask("later", "2027-03-01");
    expect(await listBoard()).toEqual(["later", "someday"]);
    expect(await listWeek()).toEqual([]);
    expect(await countTasksAfter(userId, TODAY)).toEqual({
      count: 1,
      next: "2027-03-01",
    });
  });

  it("stay out of the week when completed", async () => {
    await addTask("someday", null);
    await getDb()
      .update(tasks)
      .set({ completedAt: new Date("2026-12-24T09:00:00Z") });
    expect(await listWeek()).toEqual([]);
    expect(await listBoard()).toEqual(["someday"]);
    expect(await listCompletedTasks(userId, ZURICH, 10)).toHaveLength(1);
  });

  it("get a date and lose it again", async () => {
    const { id } = await addTask("a", null);
    await moveTasks(userId, [{ id, dueDate: TODAY }]);
    expect(await listWeek()).toEqual(["a"]);
    await moveTasks(userId, [{ id, dueDate: null }]);
    expect(await listWeek()).toEqual([]);
    await updateTask(userId, id, input({ repeat: "weekly" }));
    const [task] = await getDb().select().from(tasks);
    expect(task).toMatchObject({ dueDate: TODAY, repeatStart: TODAY });
    await updateTask(userId, id, input({ dueDate: null }));
    expect(await getDb().select().from(tasks)).toMatchObject([
      { dueDate: null, repeat: null, repeatStart: null },
    ]);
  });

  it("does not take the date of a repeating task away", async () => {
    const { id } = await createTask(userId, input({ repeat: "weekly" }));
    await moveTasks(userId, [{ id, dueDate: null }]);
    expect(await listWeek()).toEqual(["a"]);
  });
});

describe("tasks with a time", () => {
  const addAt = (title: string, dueTime: string, values = {}) =>
    createTask(userId, input({ title, dueTime, ...values }));
  const find = async (id: string) =>
    (await listAllTasks(userId)).find((task) => task.id === id);

  it("come first on their day, in the order of the clock", async () => {
    await addTask("any time", TODAY);
    await addAt("afternoon", "14:30");
    await addAt("morning", "09:00");
    await addTask("before", "2026-12-23");
    expect(await listTitles()).toEqual([
      "before",
      "morning",
      "afternoon",
      "any time",
    ]);
  });

  it("keep it on another day, and lose it with the date", async () => {
    const { id } = await addAt("a", "14:30");
    await moveTasks(userId, [{ id, dueDate: "2026-12-28" }]);
    expect(await find(id)).toMatchObject({ dueTime: "14:30" });

    const { before } = await changeTasks(
      userId,
      [id],
      { dueDate: null },
      TODAY,
    );
    expect(await find(id)).toMatchObject({ dueDate: null, dueTime: null });
    await restoreTasks(userId, before, TODAY);
    expect(await find(id)).toMatchObject({
      dueDate: "2026-12-28",
      dueTime: "14:30",
    });
  });

  it("have it again in a copy and in the next one of a series", async () => {
    const { id } = await addAt("a", "14:30", { repeat: "weekly" });
    const copy = await duplicateTask(userId, id, TODAY);
    await completeTask(userId, id, TODAY);
    const all = await listAllTasks(userId);
    expect(all).toHaveLength(3);
    expect(all.every(({ dueTime }) => dueTime === "14:30")).toBe(true);
    expect(await find(copy!)).toMatchObject({ dueDate: TODAY });
  });

  it("keep it if a change does not say anything about it", async () => {
    const { id } = await addAt("a", "14:30");
    await updateTask(userId, id, input({ title: "b" }));
    expect(await find(id)).toMatchObject({ title: "b", dueTime: "14:30" });
    await updateTask(userId, id, input({ dueTime: null }));
    expect(await find(id)).toMatchObject({ dueTime: null });
  });
});

describe("tasks with a priority", () => {
  const add = (title: string, priority?: Priority, values = {}) =>
    createTask(userId, input({ title, priority, ...values }));
  const find = async (id: string) =>
    (await listAllTasks(userId)).find((task) => task.id === id);

  it("have none unless one is given", async () => {
    expect(await add("a")).toMatchObject({ priority: 0 });
  });

  it("come first on their day, after those with a time", async () => {
    await add("none");
    await add("low", 1);
    await add("high", 3);
    await add("low at two", 1, { dueTime: "14:00" });
    await add("high at two", 3, { dueTime: "14:00" });
    await add("before", 0, { dueDate: "2026-12-23" });
    const order = [
      "before",
      "high at two",
      "low at two",
      "high",
      "low",
      "none",
    ];
    expect(await listTitles()).toEqual(order);
    // As the browser sorts them before the server has answered.
    const shown = await listTodayTasks(userId, TODAY, ZURICH);
    expect(
      applyMoves(shown.toReversed(), []).map(({ title }) => title),
    ).toEqual(order);
  });

  it("do not move on the board", async () => {
    const listBoard = async () =>
      (await listBoardTasks(userId, {}, TODAY, ZURICH)).map(
        ({ title }) => title,
      );
    const a = await add("a");
    const b = await add("b");
    await changeTasks(userId, [b.id], { priority: 3 }, TODAY);
    expect(await listBoard()).toEqual(["a", "b"]);
    await placeTask(userId, { id: a.id, column: "todo", beforeId: null });
    await changeTasks(userId, [a.id], { priority: 3 }, TODAY);
    expect(await listBoard()).toEqual(["b", "a"]);
  });

  it("have it again in a copy and in the next one of a series", async () => {
    const { id } = await add("a", 2, { repeat: "weekly" });
    await duplicateTask(userId, id, TODAY);
    await completeTask(userId, id, TODAY);
    const all = await listAllTasks(userId);
    expect(all.map(({ priority }) => priority)).toEqual([2, 2, 2]);
  });

  it("keep it if a change does not say anything about it", async () => {
    const { id } = await add("a", 2);
    await updateTask(userId, id, input({ title: "b" }));
    expect(await find(id)).toMatchObject({ title: "b", priority: 2 });
    await updateTask(userId, id, input({ priority: 0 }));
    expect(await find(id)).toMatchObject({ priority: 0 });
  });

  it("cannot be changed by others", async () => {
    const { id } = await add("a", 2);
    await updateTask(otherUserId, id, input({ priority: 0 }));
    expect(
      await changeTasks(otherUserId, [id], { priority: 0 }, TODAY),
    ).toMatchObject({ before: [] });
    const { statusId, position, completedAt, ...task } = (await find(id))!;
    const { dueDate, dueTime, repeatStart, listId, projectId } = task;
    const state = { id, statusId, position, completedAt, dueDate, dueTime };
    await restoreTasks(
      otherUserId,
      [{ ...state, repeatStart, listId, projectId, priority: 0 }],
      TODAY,
    );
    expect(await find(id)).toMatchObject({ priority: 2 });
  });

  it("refuses a priority that does not exist", async () => {
    await expect(add("a", 4 as Priority)).rejects.toThrow();
  });
});

describe("countCompletedByDay", () => {
  it("counts by the day in the given time zone, only for the user", async () => {
    const done = (completedAt: string, values = {}) => ({
      ...input({}),
      userId,
      completedAt: new Date(completedAt),
      ...values,
    });
    await getDb()
      .insert(tasks)
      .values([
        done("2026-12-22T11:00:00Z"),
        done("2026-12-23T11:00:00Z"),
        done("2026-12-23T23:30:00Z"),
        done("2026-12-24T09:00:00Z"),
        done("2026-12-24T09:00:00Z", { deletedAt: new Date() }),
        done("2026-12-24T09:00:00Z", { userId: otherUserId }),
      ]);
    await addTask("open", TODAY);

    expect(await countCompletedByDay(userId, "2026-12-23", ZURICH)).toEqual(
      new Map([
        ["2026-12-23", 1],
        ["2026-12-24", 2],
      ]),
    );
  });
});

describe("listCompletedTasks", () => {
  it("lists the latest first with the day in the given time zone", async () => {
    const done = (title: string, completedAt: string) => ({
      ...input({ title }),
      userId,
      completedAt: new Date(completedAt),
    });
    await getDb()
      .insert(tasks)
      .values([
        done("noon", "2026-12-23T11:00:00Z"),
        done("after midnight", "2026-12-23T23:30:00Z"),
      ]);
    await addTask("open", TODAY);

    expect(await listCompletedTasks(userId, ZURICH, 10)).toMatchObject([
      { title: "after midnight", completedOn: "2026-12-24" },
      { title: "noon", completedOn: "2026-12-23" },
    ]);
    expect(await listCompletedTasks(userId, ZURICH, 1)).toHaveLength(1);
    expect(await listCompletedTasks(otherUserId, ZURICH, 10)).toEqual([]);
  });
});

describe("completed tasks of some lists", () => {
  it("are listed and counted, also those without a list", async () => {
    const work = (await createList(userId, "Work"))!;
    const home = (await createList(userId, "Home"))!;
    for (const [title, listId] of [
      ["work", work],
      ["home", home],
      ["none", null],
    ] as const) {
      await getDb()
        .insert(tasks)
        .values({
          ...input({ title, listId }),
          userId,
          completedAt: new Date("2026-12-24T09:00:00Z"),
        });
    }
    const find = async (...listIds: string[]) => {
      const found = await listCompletedTasks(userId, ZURICH, 10, listIds);
      const counts = await countCompletedByDay(userId, TODAY, ZURICH, listIds);
      expect(counts.get(TODAY) ?? 0).toBe(found.length);
      return found.map(({ title }) => title).sort();
    };

    expect(await find()).toEqual(["home", "none", "work"]);
    expect(await find(work)).toEqual(["work"]);
    expect(await find(NONE)).toEqual(["none"]);
    expect(await find(home, NONE)).toEqual(["home", "none"]);
  });
});

describe("listCompletedTasksOfDays and listOpenTasksUntil", () => {
  it("starts and ends a day at midnight of the time zone, also when clocks change", async () => {
    // October 25 has 25 hours in Zurich, and March 29 has 23.
    for (const [day, start, end] of [
      ["2026-10-25", "2026-10-24T22:00:00Z", "2026-10-25T23:00:00Z"],
      ["2026-03-29", "2026-03-28T23:00:00Z", "2026-03-29T22:00:00Z"],
    ]) {
      const [from, to] = [Date.parse(start), Date.parse(end)];
      await getDb().delete(tasks);
      await getDb()
        .insert(tasks)
        .values(
          [from - 1, from, to - 1, to].map((time, index) => ({
            userId,
            title: `${index}`,
            dueDate: day,
            completedAt: new Date(time),
          })),
        );
      const days = { from: day, to: day };
      const getTitles = (found: { title: string }[]) =>
        found.map(({ title }) => title).sort();
      expect(
        getTitles(await listCompletedTasksOfDays(userId, days, ZURICH)),
      ).toEqual(["1", "2"]);
      expect(
        getTitles(await listTasksOfDays(userId, days, "2027-01-01", ZURICH)),
      ).toEqual(["1", "2"]);
      expect(getTitles(await listBoardTasks(userId, {}, day, ZURICH))).toEqual([
        "1",
        "2",
        "3",
      ]);
    }
  });

  it("list what a review of the week needs", async () => {
    const done = (title: string, completedAt: string) => ({
      ...input({ title, dueDate: null }),
      userId,
      completedAt: new Date(completedAt),
    });
    await getDb()
      .insert(tasks)
      .values([
        done("Monday", "2026-12-20T23:30:00Z"),
        done("Sunday before", "2026-12-20T22:30:00Z"),
        done("Sunday", "2026-12-27T22:30:00Z"),
        done("Monday after", "2026-12-27T23:30:00Z"),
      ]);
    await addTask("long ago", "2026-01-01");
    await addTask("last day", "2026-12-27");
    await addTask("too late", "2026-12-28");
    const week = { from: "2026-12-21", to: "2026-12-27" };

    expect(await listCompletedTasksOfDays(userId, week, ZURICH)).toMatchObject([
      { title: "Monday", completedOn: week.from },
      { title: "Sunday", completedOn: week.to },
    ]);
    expect(await listOpenTasksUntil(userId, week.to)).toMatchObject([
      { title: "long ago" },
      { title: "last day" },
    ]);
    expect(await listCompletedTasksOfDays(otherUserId, week, ZURICH)).toEqual(
      [],
    );
    expect(await listOpenTasksUntil(otherUserId, week.to)).toEqual([]);
  });
});

describe("duplicateTask", () => {
  const listTitles = async () =>
    (await listBoardTasks(userId, {}, "2026-01-01", ZURICH)).map(
      ({ title }) => title,
    );

  it("adds a copy that is still to do, below the task", async () => {
    const listId = await createList(userId, "Home");
    await addTask("last", TODAY);
    const task = await createTask(
      userId,
      input({
        title: "twice",
        notes: "Two of them",
        dueDate: "2026-12-20",
        repeat: "weekly",
        listId,
        steps: [{ id: "a", title: "One", done: true }],
      }),
    );
    await placeTask(userId, { id: task.id, column: "todo", beforeId: null });
    await addTask("first", TODAY);
    await placeTask(userId, { id: task.id, column: "todo", beforeId: null });

    const copyId = await duplicateTask(userId, task.id, TODAY);
    const [copy] = await getDb()
      .select()
      .from(tasks)
      .where(eq(tasks.id, copyId!));
    expect(copy).toMatchObject({
      title: "twice",
      notes: "Two of them",
      // It is not overdue from the start.
      dueDate: TODAY,
      repeat: null,
      repeatStart: null,
      listId,
      steps: [{ id: "a", title: "One", done: false }],
      completedAt: null,
      statusId: null,
      blockId: null,
    });
    const order = await listBoardTasks(userId, {}, "2026-01-01", ZURICH);
    const at = order.findIndex(({ id }) => id === task.id);
    expect(order[at + 1].id).toBe(copyId);
  });

  it("copies a completed task without a date", async () => {
    const task = await addTask("again", null);
    await completeTask(userId, task.id, TODAY);
    const copyId = await duplicateTask(userId, task.id, TODAY);
    expect(copyId).toBeDefined();
    expect(await listTitles()).toEqual(["again", "again"]);
  });

  it("ignores the tasks of others", async () => {
    const task = await addTask("mine", TODAY);
    expect(await duplicateTask(otherUserId, task.id, TODAY)).toBeUndefined();
    expect(await listTitles()).toEqual(["mine"]);
  });
});

describe("searchTasks", () => {
  const search = async (...words: string[]) =>
    (await searchTasks(userId, words, ZURICH, 100)).map((task) => task.title);

  it("finds every word in the title or notes, ignoring case", async () => {
    await createTask(userId, input({ title: "Call Ärztin", notes: "Knee" }));
    await addTask("Call Anna", TODAY);
    expect(await search("call")).toEqual(["Call Ärztin", "Call Anna"]);
    expect(await search("KNEE", "call")).toEqual(["Call Ärztin"]);
    expect(await search("ärzt")).toEqual(["Call Ärztin"]);
    expect(await search("call", "missing")).toEqual([]);
    expect(await search()).toEqual([]);
  });

  it("treats wildcards as normal characters", async () => {
    await addTask("100% a_b c\\d", TODAY);
    await addTask("100 axb cd", TODAY);
    for (const word of ["0%", "a_b", "c\\d", "%", "_", "\\"]) {
      expect(await search(word)).toEqual(["100% a_b c\\d"]);
    }
  });

  it("lists open tasks by date, then completed ones with their day", async () => {
    await addTask("a later", "2027-01-05");
    await addTask("a overdue", "2026-12-20");
    await getDb()
      .insert(tasks)
      .values(
        ["2026-12-01T09:00:00Z", "2026-12-10T23:30:00Z"].map((date) => ({
          userId,
          title: `a done ${date.slice(0, 10)}`,
          dueDate: TODAY,
          completedAt: new Date(date),
        })),
      );
    const found = await searchTasks(userId, ["a"], ZURICH, 100);
    expect(found.map((task) => [task.title, task.completedOn])).toEqual([
      ["a overdue", null],
      ["a later", null],
      ["a done 2026-12-10", "2026-12-11"],
      ["a done 2026-12-01", "2026-12-01"],
    ]);
    expect(await searchTasks(userId, ["a"], ZURICH, 2)).toHaveLength(2);
  });

  it("hides deleted tasks and those of other users", async () => {
    await createTask(otherUserId, input({ title: "secret" }));
    await addTask("secret", TODAY);
    const [task] = await listTodayTasks(userId, TODAY, ZURICH);
    expect(await search("secret")).toHaveLength(1);
    await deleteTasks(userId, [task.id]);
    expect(await search("secret")).toEqual([]);
  });
});

describe("changing tasks", () => {
  it("updates title and due date of only the given task", async () => {
    await addTask("a", TODAY);
    await addTask("b", TODAY);
    const [a] = await listTodayTasks(userId, TODAY, ZURICH);

    await updateTask(
      userId,
      a.id,
      input({
        title: "a2",
        dueDate: "2026-12-25",
        listId: null,
      }),
    );

    expect(await listTitles()).toEqual(["b"]);
    expect(await listUpcomingTasks(userId, TODAY)).toEqual([
      {
        ...a,
        title: "a2",
        dueDate: "2026-12-25",
        editedAt: expect.any(Date),
      },
    ]);
  });

  it("moves several open tasks at once, each to its own date", async () => {
    const first = await addTask("first", "2026-12-20");
    const second = await addTask("second", "2026-12-21");
    const done = await addTask("done", TODAY);
    await addTask("other", TODAY);
    await completeTask(userId, done.id, TODAY);

    await moveTasks(userId, [
      { id: first.id, dueDate: "2026-12-26" },
      { id: second.id, dueDate: "2026-12-27" },
      { id: done.id, dueDate: "2026-12-28" },
    ]);

    const rows = await getDb().select().from(tasks).orderBy(tasks.dueDate);
    expect(
      Object.fromEntries(rows.map(({ title, dueDate }) => [title, dueDate])),
    ).toEqual({
      first: "2026-12-26",
      second: "2026-12-27",
      done: TODAY,
      other: TODAY,
    });
  });

  it("stores notes with line breaks", async () => {
    const notes = "first\nsecond";
    await createTask(userId, input({ notes }));
    expect(await listTodayTasks(userId, TODAY, ZURICH)).toMatchObject([
      { notes },
    ]);
  });

  it("completes and reopens only the given task", async () => {
    await addTask("a", TODAY);
    await addTask("b", TODAY);
    const [a] = await listTodayTasks(userId, TODAY, ZURICH);

    await completeTask(userId, a.id, TODAY);
    const completed = await getDb().select().from(tasks);
    expect(
      completed.filter((task) => task.completedAt).map((task) => task.id),
    ).toEqual([a.id]);

    await reopenTask(userId, a.id);
    const reopened = await getDb().select().from(tasks);
    expect(reopened.every((task) => task.completedAt === null)).toBe(true);
  });

  it("deletes only the given task", async () => {
    await addTask("a", TODAY);
    await addTask("b", TODAY);
    const [a] = await listTodayTasks(userId, TODAY, ZURICH);
    await deleteTasks(userId, [a.id]);
    expect(await listTitles()).toEqual(["b"]);
  });

  it("restores a deleted task unchanged", async () => {
    await addTask("a", TODAY);
    const before = await listTodayTasks(userId, TODAY, ZURICH);
    await deleteTasks(userId, [before[0].id]);
    expect(await listTitles()).toEqual([]);

    await restoreTask(otherUserId, before[0].id);
    expect(await listTitles()).toEqual([]);

    await restoreTask(userId, before[0].id);
    expect(await listTodayTasks(userId, TODAY, ZURICH)).toEqual(before);
  });

  it("hides a deleted task everywhere", async () => {
    const listId = await createList(userId, "Home");
    await addTask("today", TODAY, listId);
    await addTask("later", "2026-12-25", listId);
    await addTask("done", TODAY, listId);
    const [today, done] = await listTodayTasks(userId, TODAY, ZURICH);
    const [later] = await listUpcomingTasks(userId, TODAY);
    await completeTask(userId, done.id, TODAY);
    for (const { id } of [today, later, done]) {
      await deleteTasks(userId, [id]);
    }

    expect(await listTitles()).toEqual([]);
    expect(await listUpcomingTasks(userId, TODAY)).toEqual([]);
    expect(await listBoardTasks(userId, { listId }, TODAY, ZURICH)).toEqual([]);
    expect(await listCompletedTasks(userId, ZURICH, 10)).toEqual([]);
  });

  it("rejects empty titles in the database", async () => {
    await expect(addTask("", TODAY)).rejects.toThrow();
  });
});

describe("access by another user", () => {
  it("does not list, change or delete the task", async () => {
    await addTask("private", TODAY);
    const [task] = await listTodayTasks(userId, TODAY, ZURICH);

    expect(await listTodayTasks(otherUserId, TODAY, ZURICH)).toEqual([]);
    expect(await listUpcomingTasks(otherUserId, "2026-12-01")).toEqual([]);
    await updateTask(
      otherUserId,
      task.id,
      input({
        title: "x",
        dueDate: TODAY,
        listId: null,
      }),
    );
    await completeTask(otherUserId, task.id, TODAY);
    await reopenTask(otherUserId, task.id);
    await moveTasks(otherUserId, [{ id: task.id, dueDate: "2026-12-25" }]);
    await placeTask(otherUserId, {
      id: task.id,
      column: DOING,
      beforeId: null,
    });
    await deleteTasks(otherUserId, [task.id]);

    expect(await listTodayTasks(userId, TODAY, ZURICH)).toEqual([task]);
  });
});

describe("the board", () => {
  const show = async () =>
    (await listBoardTasks(userId, {}, "2026-12-18", ZURICH)).map(
      ({ title, statusId, completedOn }) =>
        `${title} ${completedOn ?? (statusId === DOING ? "doing" : "todo")}`,
    );
  const place = (id: string, column: string, beforeId?: string) =>
    placeTask(userId, { id, column, beforeId: beforeId ?? null });

  it("sorts by date until a task is moved, and puts new ones first", async () => {
    const b = await addTask("b", "2026-12-26");
    const a = await addTask("a", "2026-12-25");
    const c = await addTask("c", "2026-12-27");
    expect(await show()).toEqual(["a todo", "b todo", "c todo"]);

    await place(c.id, "todo", b.id);
    expect(await show()).toEqual(["a todo", "c todo", "b todo"]);
    await place(a.id, DOING);
    await addTask("new", "2027-01-31");
    expect(await show()).toEqual(["new todo", "a doing", "c todo", "b todo"]);
  });

  it("shows what was completed since a day, latest first", async () => {
    const done = { userId, dueDate: TODAY };
    await getDb()
      .insert(tasks)
      .values([
        { ...done, title: "old", completedAt: new Date("2026-12-17T12:00Z") },
        { ...done, title: "first", completedAt: new Date("2026-12-18T12:00Z") },
        { ...done, title: "last", completedAt: new Date("2026-12-23T12:00Z") },
      ]);
    await addTask("open", TODAY);
    expect(await show()).toEqual([
      "last 2026-12-23",
      "first 2026-12-18",
      "open todo",
    ]);
  });

  it("reopens a completed task where it is put", async () => {
    const a = await addTask("a", TODAY);
    const b = await addTask("b", TODAY);
    await completeTask(userId, b.id, TODAY);
    await place(b.id, "todo", a.id);
    expect(await show()).toEqual(["b todo", "a todo"]);
    await placeTask(userId, { id: a.id, column: "todo" });
    expect(await show()).toEqual(["a todo", "b todo"]);
  });

  it("orders each status on its own", async () => {
    const waiting = "d0000000-0000-4000-8000-000000000002";
    await getDb()
      .insert(statuses)
      .values({ id: waiting, userId, title: "Waiting", position: 2 });
    const [a, b, c] = [
      await addTask("a", TODAY),
      await addTask("b", TODAY),
      await addTask("c", TODAY),
    ];
    await place(a.id, DOING);
    await place(b.id, waiting);
    await place(c.id, waiting, b.id);
    const rows = await getDb().select().from(tasks).orderBy(tasks.title);
    expect(rows.map(({ statusId, position }) => [statusId, position])).toEqual([
      [DOING, 1],
      [waiting, 2],
      [waiting, 1],
    ]);
  });

  it("gives a reopened task back its status", async () => {
    const { id } = await addTask("a", TODAY);
    await place(id, DOING);
    await completeTask(userId, id, TODAY);
    await reopenTask(userId, id);
    expect(await show()).toEqual(["a doing"]);
  });

  it("leaves the tasks of a deleted status to do", async () => {
    const { id } = await addTask("a", TODAY);
    await place(id, DOING);
    const { before: states } = await changeTasks(
      userId,
      [id],
      { column: "done" },
      TODAY,
    );
    await getDb().delete(statuses);
    await restoreTasks(userId, states, TODAY);
    expect(await show()).toEqual(["a todo"]);
    await place(id, DOING);
    expect(await show()).toEqual(["a todo"]);
  });

  it("does not take the status of someone else", async () => {
    const [{ id }] = await getDb()
      .insert(tasks)
      .values({ userId: otherUserId, title: "x" })
      .returning();
    await placeTask(otherUserId, { id, column: DOING });
    await changeTasks(otherUserId, [id], { column: DOING }, TODAY);
    expect(await getDb().select().from(tasks)).toMatchObject([
      { statusId: null },
    ]);
  });

  it("keeps every task when two are moved at once", async () => {
    const added = [];
    for (const title of ["a", "b", "c", "d"]) {
      added.push(await addTask(title, TODAY));
    }
    await Promise.all(added.map(({ id }) => place(id, DOING)));
    const rows = await getDb().select().from(tasks).orderBy(tasks.position);
    expect(rows.map(({ position }) => position)).toEqual([1, 2, 3, 4]);
  });
});

describe("lists", () => {
  it("shows the open tasks of the list and those completed today", async () => {
    const home = await createList(userId, "Home");
    const work = await createList(userId, "Work");
    await addTask("later", "2027-01-08", home);
    await addTask("today", TODAY, home);
    await addTask("work", TODAY, work);
    await addTask("no list", TODAY);
    const done = { userId, dueDate: TODAY, listId: home };
    await getDb()
      .insert(tasks)
      .values([
        {
          ...done,
          title: "done today",
          completedAt: new Date("2026-12-24T09:00:00Z"),
        },
        {
          ...done,
          title: "done yesterday",
          completedAt: new Date("2026-12-23T09:00:00Z"),
        },
      ]);

    const found = await listBoardTasks(userId, { listId: home }, TODAY, ZURICH);
    expect(found.map(({ title }) => title)).toEqual([
      "done today",
      "today",
      "later",
    ]);
  });

  it("keeps the tasks of a deleted list", async () => {
    const home = await createList(userId, "Home");
    await addTask("a", TODAY, home);
    await deleteList(userId, home);
    expect(await listLists(userId)).toEqual([]);
    expect(await listTodayTasks(userId, TODAY, ZURICH)).toMatchObject([
      { title: "a", listId: null },
    ]);
  });

  it("moves a task to another list", async () => {
    const home = await createList(userId, "Home");
    await addTask("a", TODAY);
    const [task] = await listTodayTasks(userId, TODAY, ZURICH);
    await updateTask(
      userId,
      task.id,
      input({
        title: "a",
        dueDate: TODAY,
        listId: home,
      }),
    );
    expect(
      await listBoardTasks(userId, { listId: home }, TODAY, ZURICH),
    ).toHaveLength(1);
  });

  it("does not let another user see, use or change a list", async () => {
    const home = await createList(userId, "Home");
    await addTask("private", TODAY, home);

    expect(await listLists(otherUserId)).toEqual([]);
    expect(
      await listBoardTasks(otherUserId, { listId: home }, TODAY, ZURICH),
    ).toEqual([]);
    await renameList(otherUserId, home, "x");
    await deleteList(otherUserId, home);
    await createTask(
      otherUserId,
      input({
        title: "intruder",
        dueDate: TODAY,
        listId: home,
      }),
    );

    expect(await listLists(userId)).toMatchObject([{ name: "Home" }]);
    expect(await listTodayTasks(otherUserId, TODAY, ZURICH)).toMatchObject([
      { title: "intruder", listId: null },
    ]);
  });
});

describe("repeating tasks", () => {
  const allTasks = () => getDb().select().from(tasks).orderBy(tasks.dueDate);

  const addRepeating = async (values: Partial<TaskInput>) => {
    await createTask(userId, input({ repeat: "weekly", ...values }));
    return (await allTasks())[0];
  };

  it("creates the next task with the same details when completed", async () => {
    const home = await createList(userId, "Home");
    const first = await addRepeating({
      title: "Water plants",
      notes: "Not the cactus",
      listId: home,
    });

    await completeTask(userId, first.id, TODAY);

    expect(await listUpcomingTasks(userId, TODAY)).toMatchObject([
      {
        title: "Water plants",
        notes: "Not the cactus",
        listId: home,
        repeat: "weekly",
        dueDate: "2026-12-31",
      },
    ]);
  });

  it("puts the next task in the place of the completed one", async () => {
    const other = await addTask("other", "2026-12-01");
    const { id } = await createTask(userId, input({ repeat: "weekly" }));
    await placeTask(userId, { id, column: "todo", beforeId: null });
    await completeTask(userId, id, TODAY);
    const board = await listBoardTasks(userId, {}, "2026-12-25", ZURICH);
    expect(board).toMatchObject([
      { id: other.id },
      { repeatOf: id, dueDate: "2026-12-31" },
    ]);
  });

  it("creates only one next task when completed twice", async () => {
    const first = await addRepeating({});
    await Promise.all([
      completeTask(userId, first.id, TODAY),
      completeTask(userId, first.id, TODAY),
    ]);
    expect(await allTasks()).toHaveLength(2);
  });

  it("removes the next task when reopened, unless it is completed", async () => {
    const first = await addRepeating({});
    await completeTask(userId, first.id, TODAY);
    await reopenTask(userId, first.id);
    expect(await allTasks()).toMatchObject([
      { id: first.id, completedAt: null },
    ]);

    await completeTask(userId, first.id, TODAY);
    const next = (await allTasks())[1];
    await completeTask(userId, next.id, TODAY);
    await reopenTask(userId, first.id);
    expect((await allTasks()).map(({ dueDate }) => dueDate)).toEqual([
      TODAY,
      "2026-12-31",
      "2027-01-07",
    ]);
  });

  it("returns to the original day after a shorter month", async () => {
    await addRepeating({ repeat: "monthly", dueDate: "2027-01-31" });
    for (const today of ["2027-01-31", "2027-02-28"]) {
      const open = (await allTasks()).find((task) => !task.completedAt)!;
      await completeTask(userId, open.id, today);
    }
    expect((await allTasks()).map(({ dueDate }) => dueDate)).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
    ]);
  });

  it.each([
    ["weekly:2:1,4", "2026-12-24", "2027-01-04"],
    ["monthly:1:last", "2027-02-28", "2027-03-31"],
  ] as const)(
    "stores %s and finds its next date",
    async (repeat, dueDate, next) => {
      const { id } = await addRepeating({ repeat, dueDate });
      await completeTask(userId, id, TODAY);
      expect(await allTasks()).toMatchObject([
        { dueDate, repeat },
        { dueDate: next, repeat },
      ]);
    },
  );

  it("refuses a repetition that does not exist", async () => {
    await expect(
      addRepeating({ repeat: "weekly:0" as TaskInput["repeat"] }),
    ).rejects.toThrow();
  });

  it("starts a new series only if the date or repetition changes", async () => {
    const { id } = await addRepeating({
      repeat: "monthly",
      dueDate: "2027-01-31",
    });
    const start = async (values: Partial<TaskInput>) => {
      await updateTask(userId, id, input(values));
      return (await allTasks())[0].repeatStart;
    };
    const same = { repeat: "monthly", dueDate: "2027-01-31" } as const;
    await getDb().update(tasks).set({ repeatStart: "2026-12-31" });

    expect(await start({ ...same, title: "renamed" })).toBe("2026-12-31");
    expect(await start({ ...same, dueDate: "2027-01-15" })).toBe("2027-01-15");
    expect(await start({ ...same, repeat: null })).toBeNull();
    expect(await start(same)).toBe("2027-01-31");
  });

  it("keeps the dates of the series when one task moves", async () => {
    const { id } = await addRepeating({ dueDate: "2026-12-28" });
    await moveTasks(userId, [{ id, dueDate: "2026-12-26" }]);
    await completeTask(userId, id, TODAY);
    expect(await allTasks()).toMatchObject([
      { dueDate: "2026-12-26" },
      { dueDate: "2027-01-04", repeat: "weekly" },
    ]);
  });
});

describe("steps", () => {
  const steps = ["Compare", "Pay", "Pack 100%"].map((title, index) => ({
    id: `00000000-0000-4000-8000-00000000000${index}`,
    title,
    done: index === 0,
  }));
  const getSteps = async (id: string) => {
    const [task] = await getDb()
      .select({ steps: tasks.steps })
      .from(tasks)
      .where(eq(tasks.id, id));
    return task.steps;
  };

  it("are kept in their order, and stay when they are not part of a change", async () => {
    const { id } = await createTask(userId, input({ steps }));
    await updateTask(userId, id, input({ title: "b" }));
    expect(await getSteps(id)).toEqual(steps);
    await updateTask(userId, id, input({ steps: [steps[2]] }));
    expect(await getSteps(id)).toEqual([steps[2]]);
    expect((await addTask("without", null)).steps).toEqual([]);
  });

  it("are checked one by one, also at the same time", async () => {
    const { id } = await createTask(userId, input({ steps }));
    await Promise.all([
      setStepDone(userId, id, steps[0].id, false),
      setStepDone(userId, id, steps[1].id, true),
      setStepDone(userId, id, steps[2].id, true),
    ]);
    expect((await getSteps(id)).map(({ done }) => done)).toEqual([
      false,
      true,
      true,
    ]);
    // Neither the steps of others nor a step that is gone.
    await setStepDone(otherUserId, id, steps[0].id, true);
    await setStepDone(userId, id, otherUserId, true);
    expect((await getSteps(id)).map(({ title }) => title)).toEqual(
      steps.map(({ title }) => title),
    );
    expect((await getSteps(id))[0].done).toBe(false);
  });

  it("are all open in the next task of a repeating one", async () => {
    const { id } = await createTask(userId, input({ steps, repeat: "daily" }));
    await completeTask(userId, id, TODAY);
    const [next] = await getDb()
      .select()
      .from(tasks)
      .where(eq(tasks.repeatOf, id));
    expect(next.steps).toEqual(steps.map((step) => ({ ...step, done: false })));
    expect(await getSteps(id)).toEqual(steps);
  });

  it("are found by the search", async () => {
    await createTask(userId, input({ title: "Trip", steps }));
    const find = async (...words: string[]) =>
      (await searchTasks(userId, words, ZURICH, 10)).length;
    expect(await find("compare")).toBe(1);
    expect(await find("trip", "100%")).toBe(1);
    // What is stored around the text is not text.
    expect(await find("title")).toBe(0);
  });
});

describe("changing several tasks", () => {
  const getAll = () =>
    getDb()
      .select()
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(tasks.createdAt, tasks.id);
  /**
   * Without what differs in a next task that was created again. Undoing a change is an
   * edit too.
   */
  const getState = async () =>
    (await getAll()).map((task) => ({
      ...task,
      id: undefined,
      createdAt: undefined,
      editedAt: undefined,
      repeatOf: task.repeatOf !== null,
    }));

  async function addSome() {
    const list = await createList(userId, "Work");
    const a = await createTask(userId, input({ title: "a", listId: list }));
    const b = await createTask(
      userId,
      input({ title: "b", dueDate: TODAY, repeat: "weekly" }),
    );
    const c = await createTask(userId, input({ title: "c", dueDate: null }));
    await placeTask(userId, { id: c.id, column: DOING, beforeId: null });
    const d = await createTask(
      userId,
      input({ title: "d", dueDate: TODAY, repeat: "daily" }),
    );
    await completeTask(userId, d.id, TODAY);
    return { list, ids: [a.id, b.id, c.id, d.id] };
  }

  it.each([
    { column: "todo" },
    { column: DOING },
    { column: "done" },
    { dueDate: "2027-01-05" },
    { dueDate: null },
    { listId: null },
    { priority: 3 },
    { deleted: true },
  ] as const)("can be undone after %j", async (change) => {
    const { ids } = await addSome();
    const before = await getState();
    const { before: states } = await changeTasks(userId, ids, change, TODAY);
    expect(states.length).toBeGreaterThan(0);
    expect(await getState()).not.toEqual(before);
    await restoreTasks(userId, states, TODAY);
    expect(await getState()).toEqual(before);
  });

  it("puts the series of a repeating task back", async () => {
    const { id } = await createTask(
      userId,
      input({ dueDate: "2026-01-31", repeat: "monthly" }),
    );
    await completeTask(userId, id, "2026-01-31");
    const [next] = (await getAll()).filter((task) => task.repeatOf === id);
    expect(next).toMatchObject({
      dueDate: "2026-02-28",
      repeatStart: "2026-01-31",
    });
    const change = { dueDate: "2026-03-03" };
    const { before: states } = await changeTasks(
      userId,
      [next.id],
      change,
      "2026-02-28",
    );
    await restoreTasks(userId, states, "2026-02-28");
    expect((await getAll()).find((task) => task.id === next.id)).toEqual({
      ...next,
      editedAt: expect.any(Date),
    });
  });

  it("puts them on top of their new column in their order", async () => {
    const ids: string[] = [];
    for (const title of ["a", "b", "c", "d"]) {
      ids.push((await createTask(userId, input({ title }))).id);
    }
    const [a, b, c, d] = ids;
    await placeTask(userId, { id: d, column: DOING, beforeId: null });
    // Not the order in which they were created.
    await placeTask(userId, { id: c, column: "todo", beforeId: a });
    const getOrder = async (column: string | null) =>
      (await listBoardTasks(userId, {}, TODAY, ZURICH))
        .filter(({ statusId }) => statusId === column)
        .map(({ title }) => title);
    const { before: states } = await changeTasks(
      userId,
      [c, b],
      { column: DOING },
      TODAY,
    );
    expect(await getOrder(DOING)).toEqual(["c", "b", "d"]);
    await restoreTasks(userId, states, TODAY);
    expect(await getOrder(DOING)).toEqual(["d"]);
    expect(await getOrder(null)).toEqual(["c", "a", "b"]);
  });

  it("changes and returns only those that differ", async () => {
    const { ids, list } = await addSome();
    const change = async (...args: [Parameters<typeof changeTasks>[2]]) =>
      (await changeTasks(userId, ids, ...args, TODAY)).before.map(({ id }) =>
        ids.indexOf(id),
      );
    expect((await change({ listId: list })).sort()).toEqual([1, 2, 3]);
    // Without its date, a repeating task would have nothing to repeat, and what is
    // done stays on its day.
    expect(await change({ dueDate: null })).toEqual([0]);
    expect((await change({ column: "done" })).sort()).toEqual([0, 1, 2]);
    expect(await change({ column: "done" })).toEqual([]);
  });

  it("does not touch the tasks and lists of others", async () => {
    const { ids } = await addSome();
    const before = await getState();
    const { before: states } = await changeTasks(
      userId,
      ids,
      { column: "done" },
      TODAY,
    );
    await restoreTasks(userId, states, TODAY);
    expect(
      await changeTasks(otherUserId, ids, { deleted: true }, TODAY),
    ).toMatchObject({ before: [] });
    const done = states.map((state) => ({ ...state, dueDate: "2030-01-01" }));
    await restoreTasks(otherUserId, done, TODAY);
    expect(await getState()).toEqual(before);

    const otherList = await createList(otherUserId, "Secret");
    await changeTasks(userId, ids, { listId: otherList }, TODAY);
    expect((await getAll()).every(({ listId }) => !listId)).toBe(true);
  });
});

describe("the last edit of a task", () => {
  const LONG_AGO = new Date("2026-01-01T12:00:00Z");
  const STEP = { id: "c0000000-0000-4000-8000-000000000001", title: "a" };
  let id: string;

  beforeEach(async () => {
    const steps = [{ ...STEP, done: false }];
    ({ id } = await createTask(userId, input({ steps })));
  });

  /** Whether each of some changes counts as an edit, one after the other. */
  async function areEdits(changes: Record<string, () => Promise<unknown>>) {
    const result: Record<string, boolean> = {};
    for (const [name, change] of Object.entries(changes)) {
      await getDb().update(tasks).set({ editedAt: LONG_AGO });
      await change();
      const [task] = await getDb().select().from(tasks).where(eq(tasks.id, id));
      result[name] = task.editedAt > LONG_AGO;
    }
    return result;
  }

  const change = (change: Parameters<typeof changeTasks>[2]) =>
    changeTasks(userId, [id], change, TODAY);

  it("is whatever changes what the task says", async () => {
    const listId = await createList(userId, "Work");
    const changes = {
      form: () => updateTask(userId, id, input({ title: "b" })),
      step: () => setStepDone(userId, id, STEP.id, true),
      date: () => moveTasks(userId, [{ id, dueDate: "2026-12-25" }]),
      status: () => placeTask(userId, { id, column: DOING, beforeId: null }),
      done: () => completeTask(userId, id, TODAY),
      reopened: () => reopenTask(userId, id),
      listOfSeveral: () => change({ listId }),
      priorityOfSeveral: () => change({ priority: 1 }),
      statusOfSeveral: () => change({ column: "todo" }),
    };
    const all = Object.keys(changes).map((name) => [name, true]);
    expect(await areEdits(changes)).toEqual(Object.fromEntries(all));
  });

  it("is not its place on the board or the trash", async () => {
    const { id: other } = await addTask("other", TODAY);
    expect(
      await areEdits({
        place: () => placeTask(userId, { id, column: "todo", beforeId: other }),
        deleted: () => deleteTasks(userId, [id]),
        restored: () => restoreTask(userId, id),
      }),
    ).toEqual({ place: false, deleted: false, restored: false });
  });
});
