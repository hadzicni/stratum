import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "./index";
import { tasks } from "./schema";
import {
  createTask,
  deleteTask,
  listTodayTasks,
  setTaskCompleted,
} from "./tasks";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";

const listTitles = async (timeZone = ZURICH) =>
  (await listTodayTasks(TODAY, timeZone)).map((task) => task.title);

beforeEach(async () => {
  await getDb().delete(tasks);
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("listTodayTasks", () => {
  it("includes open tasks due today or earlier, but not later", async () => {
    await createTask("tomorrow", "2026-12-25");
    await createTask("today", TODAY);
    await createTask("overdue", "2026-12-20");
    expect(await listTitles()).toEqual(["overdue", "today"]);
  });

  it("keeps tasks completed today at the end and hides older ones", async () => {
    await getDb()
      .insert(tasks)
      .values([
        {
          title: "done today",
          dueDate: "2026-12-20",
          completedAt: new Date("2026-12-24T09:00:00Z"),
        },
        {
          title: "done yesterday",
          dueDate: TODAY,
          completedAt: new Date("2026-12-23T09:00:00Z"),
        },
      ]);
    await createTask("open", TODAY);
    expect(await listTitles()).toEqual(["open", "done today"]);
  });

  it("assigns the completion day in the given time zone", async () => {
    await getDb()
      .insert(tasks)
      .values({
        title: "done after midnight",
        dueDate: TODAY,
        completedAt: new Date("2026-12-23T23:30:00Z"),
      });
    expect(await listTitles(ZURICH)).toEqual(["done after midnight"]);
    expect(await listTitles("UTC")).toEqual([]);
  });
});

describe("changing tasks", () => {
  it("completes and reopens only the given task", async () => {
    await createTask("a", TODAY);
    await createTask("b", TODAY);
    const [a] = await listTodayTasks(TODAY, ZURICH);

    await setTaskCompleted(a.id, true);
    const completed = await getDb().select().from(tasks);
    expect(
      completed.filter((task) => task.completedAt).map((task) => task.id),
    ).toEqual([a.id]);

    await setTaskCompleted(a.id, false);
    const reopened = await getDb().select().from(tasks);
    expect(reopened.every((task) => task.completedAt === null)).toBe(true);
  });

  it("deletes only the given task", async () => {
    await createTask("a", TODAY);
    await createTask("b", TODAY);
    const [a] = await listTodayTasks(TODAY, ZURICH);
    await deleteTask(a.id);
    expect(await listTitles()).toEqual(["b"]);
  });

  it("rejects empty titles in the database", async () => {
    await expect(createTask("", TODAY)).rejects.toThrow();
  });
});
