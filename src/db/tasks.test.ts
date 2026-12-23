import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "./index";
import { tasks, user } from "./schema";
import {
  createTask,
  deleteTask,
  listTodayTasks,
  listUpcomingTasks,
  setTaskCompleted,
  updateTask,
} from "./tasks";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";

let userId: string;
let otherUserId: string;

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
    await createTask(userId, "tomorrow", "2026-12-25");
    await createTask(userId, "today", TODAY);
    await createTask(userId, "overdue", "2026-12-20");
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
    await createTask(userId, "open", TODAY);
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
    await createTask(userId, "next week", "2026-12-31");
    await createTask(userId, "tomorrow", "2026-12-25");
    await createTask(userId, "today", TODAY);
    await createTask(userId, "overdue", "2026-12-20");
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
    await createTask(userId, "a", TODAY);
    await createTask(userId, "b", TODAY);
    const [a] = await listTodayTasks(userId, TODAY, ZURICH);

    await updateTask(userId, a.id, { title: "a2", dueDate: "2026-12-25" });

    expect(await listTitles()).toEqual(["b"]);
    expect(await listUpcomingTasks(userId, TODAY)).toEqual([
      { ...a, title: "a2", dueDate: "2026-12-25" },
    ]);
  });

  it("completes and reopens only the given task", async () => {
    await createTask(userId, "a", TODAY);
    await createTask(userId, "b", TODAY);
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
    await createTask(userId, "a", TODAY);
    await createTask(userId, "b", TODAY);
    const [a] = await listTodayTasks(userId, TODAY, ZURICH);
    await deleteTask(userId, a.id);
    expect(await listTitles()).toEqual(["b"]);
  });

  it("rejects empty titles in the database", async () => {
    await expect(createTask(userId, "", TODAY)).rejects.toThrow();
  });
});

describe("access by another user", () => {
  it("does not list, change or delete the task", async () => {
    await createTask(userId, "private", TODAY);
    const [task] = await listTodayTasks(userId, TODAY, ZURICH);

    expect(await listTodayTasks(otherUserId, TODAY, ZURICH)).toEqual([]);
    expect(await listUpcomingTasks(otherUserId, "2026-12-01")).toEqual([]);
    await updateTask(otherUserId, task.id, { title: "x", dueDate: TODAY });
    await setTaskCompleted(otherUserId, task.id, true);
    await deleteTask(otherUserId, task.id);

    expect(await listTodayTasks(userId, TODAY, ZURICH)).toEqual([task]);
  });
});
