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

import { getDb } from "@/db";
import { statuses, tasks, user } from "@/db/schema";
import { createList } from "@/db/tasks/lists";
import { changeTasks, restoreTasks } from "@/db/tasks/task-changes";
import { listBoardTasks } from "@/db/tasks/task-queries";
import { completeTask, createTask, placeTask } from "@/db/tasks/tasks";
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
