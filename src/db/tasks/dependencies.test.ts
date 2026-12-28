import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { createPageTask } from "@/db/pages/page-tasks";
import { restorePage, trashPage } from "@/db/pages/page-trash";
import { createPage } from "@/db/pages/pages";
import { createProject } from "@/db/projects/projects";
import { taskDependencies, user } from "@/db/schema";
import { findPossibleBlockers } from "@/db/tasks/dependencies";
import { changeTasks } from "@/db/tasks/task-changes";
import { listBoardTasks, listTasks } from "@/db/tasks/task-queries";
import {
  completeTask,
  createTask,
  deleteTasks,
  duplicateTask,
  reopenTask,
  restoreTask,
  updateTask,
} from "@/db/tasks/tasks";
import type { TaskInput } from "@/lib/tasks/task-input";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";

let userId: string;
let otherUserId: string;

const input = (title: string, values: Partial<TaskInput> = {}): TaskInput => ({
  title,
  notes: null,
  dueDate: null,
  repeat: null,
  listId: null,
  ...values,
});

const add = async (title: string, values?: Partial<TaskInput>) =>
  (await createTask(userId, input(title, values))).id;

/** Whether it was saved. */
const wait = async (id: string, title: string, waitsFor: string[]) =>
  !(await updateTask(userId, id, input(title, { waitsFor }))).error;

const find = async (id: string) => (await listTasks(userId, [id]))[0];

const getTitles = (related: { title: string }[]) =>
  related.map(({ title }) => title).sort();

beforeEach(async () => {
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { firstName: "Ada", lastName: "L", email: "ada@example.com" },
      { firstName: "Bob", lastName: "L", email: "bob@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
});

afterAll(() => getDb().$client.end());

describe("dependencies", () => {
  it("are visible from both sides", async () => {
    const [a, b, c] = [await add("a"), await add("b"), await add("c")];
    expect(await wait(c, "c", [a, b])).toBe(true);
    expect(getTitles((await find(c)).waitsFor)).toEqual(["a", "b"]);
    expect(await find(a)).toMatchObject({
      waitsFor: [],
      neededFor: [{ id: c, title: "c", done: false }],
    });
    const board = await listBoardTasks(userId, {}, TODAY, ZURICH);
    expect(board.find(({ id }) => id === c)!.waitsFor).toHaveLength(2);

    await wait(c, "c", [b]);
    expect(getTitles((await find(c)).waitsFor)).toEqual(["b"]);
    expect((await find(a)).neededFor).toEqual([]);
  });

  it("stay as they are when a change does not mention them", async () => {
    const [a, b] = [await add("a"), await add("b")];
    await wait(b, "b", [a]);
    await updateTask(userId, b, input("Renamed"));
    expect(await find(b)).toMatchObject({
      title: "Renamed",
      waitsFor: [{ id: a }],
    });
  });

  it("never go in a circle, and then change nothing else either", async () => {
    const [a, b, c] = [await add("a"), await add("b"), await add("c")];
    expect(await wait(a, "Renamed", [a])).toBe(false);
    await wait(b, "b", [a]);
    await wait(c, "c", [b]);
    expect(await wait(a, "Renamed", [c])).toBe(false);
    expect(await find(a)).toMatchObject({ title: "a", waitsFor: [] });

    // What is done or in the trash may come back.
    await completeTask(userId, b, TODAY);
    expect(await wait(a, "a", [c])).toBe(false);
    await deleteTasks(userId, [b]);
    expect(await wait(a, "a", [c])).toBe(false);
  });

  it("never go in a circle when two change at once", async () => {
    for (let round = 0; round < 10; round++) {
      const ids = [await add("a"), await add("b"), await add("c")];
      const saved = await Promise.all(
        ids.map((id, index) => wait(id, "task", [ids[(index + 1) % 3]])),
      );
      expect(saved.filter(Boolean)).toHaveLength(2);
    }
  });

  it("say what a task still waited for when it gets done", async () => {
    const [a, b, c] = [await add("a"), await add("b"), await add("c")];
    await wait(c, "c", [a, b]);
    await completeTask(userId, a, TODAY);
    expect((await find(c)).waitsFor).toMatchObject([
      { title: "a", done: true },
      { title: "b", done: false },
    ]);
    expect(await completeTask(userId, c, TODAY)).toEqual(["b"]);

    await reopenTask(userId, c);
    await deleteTasks(userId, [b]);
    expect(await completeTask(userId, c, TODAY)).toEqual([]);
  });

  it("count what gets done together as done", async () => {
    const [a, b, c] = [await add("a"), await add("b"), await add("c")];
    await wait(b, "b", [a]);
    await wait(c, "c", [a, b]);
    const done = { column: "done" };
    expect(await changeTasks(userId, [c], done, TODAY)).toMatchObject({
      before: [{ id: c }],
      waitingIds: [c],
    });
    await reopenTask(userId, c);
    expect(await changeTasks(userId, [c, b, a], done, TODAY)).toMatchObject({
      waitingIds: [],
    });
  });

  it("come back with a task from the trash, also after a change", async () => {
    const page = await createPage(userId, { parentId: null });
    const a = await add("a");
    const b = await add("b");
    const c = await createPageTask(
      userId,
      { pageId: page!, blockId: "b0000000-0000-4000-8000-000000000001" },
      input("c"),
    );
    await wait(b, "b", [a, c!.id]);
    await deleteTasks(userId, [a]);
    await trashPage(userId, page!);
    expect((await find(b)).waitsFor).toEqual([]);

    await wait(b, "b", []);
    await restoreTask(userId, a);
    await restorePage(userId, page!);
    expect(getTitles((await find(b)).waitsFor)).toEqual(["a", "c"]);
  });

  it("are not taken over by the next task of a series or a copy", async () => {
    const a = await add("a");
    const b = await add("b", { dueDate: TODAY, repeat: "daily" });
    const repeating = { dueDate: TODAY, repeat: "daily" as const };
    await updateTask(userId, b, input("b", { ...repeating, waitsFor: [a] }));
    const copy = await duplicateTask(userId, b, TODAY);
    expect((await find(copy!)).waitsFor).toEqual([]);

    expect(await completeTask(userId, b, TODAY)).toEqual(["a"]);
    const next = (await listBoardTasks(userId, {}, TODAY, ZURICH)).find(
      ({ repeatOf }) => repeatOf === b,
    );
    expect(next).toMatchObject({ waitsFor: [], neededFor: [] });
  });

  it("are out of reach for other users", async () => {
    const [a, b] = [await add("a"), await add("b")];
    const foreign = (await createTask(otherUserId, input("secret"))).id;
    await wait(b, "b", [a]);

    // Neither theirs nor with one of theirs.
    await updateTask(otherUserId, b, input("x", { waitsFor: [] }));
    await updateTask(otherUserId, b, input("x", { waitsFor: [foreign] }));
    await updateTask(otherUserId, foreign, input("secret", { waitsFor: [a] }));
    await wait(a, "a", [foreign]);
    expect(await getDb().select().from(taskDependencies)).toMatchObject([
      { taskId: b, waitsForId: a },
    ]);
    await expect(
      getDb()
        .insert(taskDependencies)
        .values({ userId, taskId: a, waitsForId: foreign }),
    ).rejects.toThrow();

    expect(
      getTitles(await findPossibleBlockers(otherUserId, a, [], 10)),
    ).toEqual(["secret"]);
    expect(await findPossibleBlockers(userId, a, ["secret"], 10)).toEqual([]);
  });
});

describe("findPossibleBlockers", () => {
  it("finds open tasks that do not wait for it, those of its project first", async () => {
    const projectId = await createProject(userId, {
      name: "Trip",
      icon: null,
      startDate: null,
      endDate: null,
    });
    const task = await add("Pack", { projectId });
    await add("Book the train", { projectId });
    await add("Buy a book");
    const waiting = await add("Book the hotel");
    const later = await add("Book a table");
    const done = await add("Book a guide");
    await wait(waiting, "Book the hotel", [task]);
    await wait(later, "Book a table", [waiting]);
    await completeTask(userId, done, TODAY);

    const search = async (...words: string[]) =>
      (await findPossibleBlockers(userId, task, words, 10)).map(
        ({ title }) => title,
      );
    expect(await search()).toEqual(["Book the train", "Buy a book"]);
    expect(await search("a", "BOOK")).toEqual(["Book the train", "Buy a book"]);
    expect(await search("hotel")).toEqual([]);
  });
});
