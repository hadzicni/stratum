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

import { toNotes } from "@/lib/tasks/notes";
import { getDb } from "@/db";
import { statuses, tasks, user } from "@/db/schema";
import { createList } from "@/db/tasks/lists";
import { changeTasks, restoreTasks } from "@/db/tasks/task-changes";
import {
  countCompletedByDay,
  countTasksAfter,
  countTasksByDay,
  listAllTasks,
  listBoardTasks,
  listCompletedTasks,
  listCompletedTasksOfDays,
  listOpenTasksUntil,
  listTasksOfDays,
  searchTasks,
} from "@/db/tasks/task-queries";
import {
  completeTask,
  createTask,
  deleteTasks,
  duplicateTask,
  moveTasks,
  placeTask,
  updateTask,
} from "@/db/tasks/tasks";
import { applyMoves } from "@/lib/dates/week";
import { NONE } from "@/lib/tasks/board-filter";
import type { Priority } from "@/lib/tasks/priority";
import type { TaskInput } from "@/lib/tasks/task-input";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";
const DOING = "d0000000-0000-4000-8000-000000000001";

let userId: string;
let otherUserId: string;

const input = (values: Partial<TaskInput>): TaskInput => ({
  title: "a",
  notes: null,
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

describe("searchTasks", () => {
  const search = async (...words: string[]) =>
    (await searchTasks(userId, words, ZURICH, 100)).map((task) => task.title);

  it("finds every word in the title or notes, ignoring case", async () => {
    await createTask(
      userId,
      input({ title: "Call Ärztin", notes: toNotes("Knee") }),
    );
    await addTask("Call Anna", TODAY);
    expect(await search("call")).toEqual(["Call Anna", "Call Ärztin"]);
    expect(await search("KNEE", "call")).toEqual(["Call Ärztin"]);
    expect(await search("ärzt")).toEqual(["Call Ärztin"]);
    expect(await search("call", "missing")).toEqual([]);
    expect(await search()).toEqual([]);
  });

  it("finds the names of files, but not how notes are stored", async () => {
    const files = [{ id: "a", name: "Invoice.pdf", size: 1, type: null }];
    const { id } = await createTask(userId, input({ title: "Pay" }));
    await getDb()
      .update(tasks)
      .set({ files, notes: toNotes("Knee") })
      .where(eq(tasks.id, id));
    expect(await search("invoice")).toEqual(["Pay"]);
    expect(await search("paragraph")).toEqual([]);
  });

  it("treats wildcards as normal characters", async () => {
    await addTask("100% a_b c\\d", TODAY);
    await addTask("100 axb cd", TODAY);
    for (const word of ["0%", "a_b", "c\\d", "%", "_", "\\"]) {
      expect(await search(word)).toEqual(["100% a_b c\\d"]);
    }
  });

  it("lists titles first, then what is open, then the last edits", async () => {
    const at = (day: string) => new Date(`2026-12-${day}T23:30:00Z`);
    await getDb()
      .insert(tasks)
      .values(
        [
          {
            title: "Only the notes",
            notes: toNotes("roof"),
            editedAt: at("20"),
          },
          { title: "Roof done", completedAt: at("10"), editedAt: at("19") },
          { title: "Roof a", editedAt: at("01") },
          { title: "Roof b", editedAt: at("02") },
        ].map((values) => ({ userId, dueDate: TODAY, ...values })),
      );
    const found = await searchTasks(userId, ["roof"], ZURICH, 100);
    expect(found.map((task) => [task.title, task.completedOn])).toEqual([
      ["Roof b", null],
      ["Roof a", null],
      ["Roof done", "2026-12-11"],
      ["Only the notes", null],
    ]);
    expect(await searchTasks(userId, ["roof"], ZURICH, 2)).toHaveLength(2);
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
