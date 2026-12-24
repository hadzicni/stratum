import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "./index";
import type { TaskInput } from "@/lib/task-input";

import { createList, deleteList, listLists, renameList } from "./lists";
import { tasks, user } from "./schema";
import {
  createTask,
  deleteTask,
  listTasksInList,
  listTodayTasks,
  listUpcomingTasks,
  setTaskCompleted,
  updateTask,
} from "./tasks";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";

let userId: string;
let otherUserId: string;

const input = (values: Partial<TaskInput>): TaskInput => ({
  title: "a",
  notes: "",
  dueDate: TODAY,
  listId: null,
  ...values,
});

const addTask = (
  title: string,
  dueDate: string,
  listId: string | null = null,
) => createTask(userId, input({ title, dueDate, listId }));

const listTitles = async (timeZone = ZURICH) =>
  (await listTodayTasks(userId, TODAY, timeZone)).map((task) => task.title);

beforeEach(async () => {
  // Also deletes the tasks of all users.
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { name: "User", email: "user@example.com" },
      { name: "Other", email: "other@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("listTodayTasks", () => {
  it("includes open tasks due today or earlier, but not later", async () => {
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

describe("listUpcomingTasks", () => {
  it("includes only open tasks due after today, earliest first", async () => {
    await addTask("next week", "2026-12-31");
    await addTask("tomorrow", "2026-12-25");
    await addTask("today", TODAY);
    await addTask("overdue", "2026-12-20");
    await getDb()
      .insert(tasks)
      .values({
        userId,
        title: "done early",
        dueDate: "2026-12-26",
        completedAt: new Date("2026-12-24T09:00:00Z"),
      });

    const upcoming = await listUpcomingTasks(userId, TODAY);
    expect(upcoming.map((task) => task.title)).toEqual([
      "tomorrow",
      "next week",
    ]);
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
      { ...a, title: "a2", dueDate: "2026-12-25" },
    ]);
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

    await setTaskCompleted(userId, a.id, true);
    const completed = await getDb().select().from(tasks);
    expect(
      completed.filter((task) => task.completedAt).map((task) => task.id),
    ).toEqual([a.id]);

    await setTaskCompleted(userId, a.id, false);
    const reopened = await getDb().select().from(tasks);
    expect(reopened.every((task) => task.completedAt === null)).toBe(true);
  });

  it("deletes only the given task", async () => {
    await addTask("a", TODAY);
    await addTask("b", TODAY);
    const [a] = await listTodayTasks(userId, TODAY, ZURICH);
    await deleteTask(userId, a.id);
    expect(await listTitles()).toEqual(["b"]);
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
    await setTaskCompleted(otherUserId, task.id, true);
    await deleteTask(otherUserId, task.id);

    expect(await listTodayTasks(userId, TODAY, ZURICH)).toEqual([task]);
  });
});

describe("lists", () => {
  it("sorts by name, ignoring case", async () => {
    await createList(userId, "b");
    await createList(userId, "C");
    await createList(userId, "A");
    expect((await listLists(userId)).map(({ name }) => name)).toEqual([
      "A",
      "b",
      "C",
    ]);
  });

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

    const found = await listTasksInList(userId, home, TODAY, ZURICH);
    expect(found.map(({ title }) => title)).toEqual([
      "today",
      "later",
      "done today",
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
    expect(await listTasksInList(userId, home, TODAY, ZURICH)).toHaveLength(1);
  });

  it("does not let another user see, use or change a list", async () => {
    const home = await createList(userId, "Home");
    await addTask("private", TODAY, home);

    expect(await listLists(otherUserId)).toEqual([]);
    expect(await listTasksInList(otherUserId, home, TODAY, ZURICH)).toEqual([]);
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
