import { eq } from "drizzle-orm";
import { toNotes } from "@/lib/tasks/notes";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { getDb } from "@/db";
import { statuses, tasks, user } from "@/db/schema";
import {
  createList,
  deleteList,
  listLists,
  renameList,
} from "@/db/tasks/lists";
import { changeTasks, restoreTasks } from "@/db/tasks/task-changes";
import {
  listBoardTasks,
  listCompletedTasks,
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
  reopenTask,
  restoreTask,
  setStepDone,
  updateTask,
} from "@/db/tasks/tasks";
import { addDays } from "@/lib/dates/week";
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
        notes: toNotes("Two of them"),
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
      notes: toNotes("Two of them"),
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
    const notes = toNotes("first\nsecond");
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
      notes: toNotes("Not the cactus"),
      listId: home,
    });

    await completeTask(userId, first.id, TODAY);

    expect(await listUpcomingTasks(userId, TODAY)).toMatchObject([
      {
        title: "Water plants",
        notes: toNotes("Not the cactus"),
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

  it("moves the next task to the trash when reopened, if it was edited", async () => {
    const first = await addRepeating({});
    await completeTask(userId, first.id, TODAY);
    const next = (await allTasks())[1];
    await updateTask(userId, next.id, { notes: toNotes("Bring the keys") });
    await reopenTask(userId, first.id);
    expect((await allTasks())[1]).toMatchObject({
      id: next.id,
      notes: toNotes("Bring the keys"),
      deletedAt: expect.any(Date),
    });

    // Another one is created then, and the edited one can come back next to it.
    await completeTask(userId, first.id, TODAY);
    await restoreTask(userId, next.id);
    expect(
      (await allTasks()).filter((task) => !task.completedAt && !task.deletedAt),
    ).toHaveLength(2);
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

  it("changes only the given fields, and nothing that has changed since", async () => {
    const { id } = await addTask("a", TODAY);
    // In another tab.
    await updateTask(userId, id, { notes: toNotes("theirs"), priority: 3 });

    expect(
      await updateTask(userId, id, { title: "b" }, { title: "a" }),
    ).toEqual({});
    expect((await allTasks())[0]).toMatchObject({
      title: "b",
      notes: toNotes("theirs"),
      priority: 3,
    });

    const result = await updateTask(
      userId,
      id,
      { notes: toNotes("mine"), title: "c" },
      { notes: null, title: "b" },
    );
    expect(result).toMatchObject({
      error: expect.stringContaining("notes"),
      current: { notes: toNotes("theirs") },
    });
    expect((await allTasks())[0]).toMatchObject({
      title: "b",
      notes: toNotes("theirs"),
    });
    await updateTask(
      userId,
      id,
      { notes: toNotes("mine") },
      { notes: toNotes("theirs") },
    );
    expect((await allTasks())[0].notes).toEqual(toNotes("mine"));
  });

  it("says why a change does not fit, or that the task is gone", async () => {
    const { id } = await addTask("a", null);
    expect(await updateTask(userId, id, { repeat: "daily" })).toEqual({
      error: "A repeating task needs a due date.",
    });
    await deleteTasks(userId, [id]);
    expect(await updateTask(userId, id, { title: "b" })).toEqual({
      error: "This task was deleted somewhere else.",
    });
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
