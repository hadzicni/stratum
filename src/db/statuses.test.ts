import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "./index";
import { MAX_STATUSES } from "@/lib/board";

import { statuses, tasks, user } from "./schema";
import {
  createFirstStatus,
  createStatus,
  listColumns,
  moveStatus,
  renameColumn,
} from "./statuses";
import { deleteStatus, listBoardTasks } from "./tasks";

let userId: string;
let otherUserId: string;

const listTitles = async (owner: string) =>
  (await listColumns(owner)).map(({ title }) => title);

beforeEach(async () => {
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

it("lists the statuses of a user in their order, between the ends", async () => {
  await getDb()
    .insert(statuses)
    .values([
      { userId, title: "Review", position: 2 },
      { userId, title: "Doing", position: 1 },
      { userId: otherUserId, title: "Secret", position: 1 },
    ]);
  expect(await listTitles(userId)).toEqual([
    "To do",
    "Doing",
    "Review",
    "Done",
  ]);
});

it("starts with one status", async () => {
  expect(await listTitles(userId)).toEqual(["To do", "Done"]);
  await createFirstStatus(userId);
  expect(await listTitles(userId)).toEqual(["To do", "Doing", "Done"]);
});

describe("own statuses", () => {
  const add = async (title: string, beforeId: string | null = null) =>
    (await createStatus(userId, title, beforeId))!;

  it("adds them before another one or before the end", async () => {
    const waiting = await add("Waiting");
    await add("Review");
    await add("Doing", waiting);
    // Someone else removed that one in the meantime.
    await add("Last", otherUserId);
    expect(await listTitles(userId)).toEqual([
      "To do",
      "Doing",
      "Waiting",
      "Review",
      "Last",
      "Done",
    ]);
  });

  it("has only as many as fit, also when several are added at once", async () => {
    const added = await Promise.all(
      Array.from({ length: MAX_STATUSES + 2 }, (_, index) =>
        createStatus(userId, `${index}`, null),
      ),
    );
    expect(added.filter(Boolean)).toHaveLength(MAX_STATUSES);
    expect(await listTitles(userId)).toHaveLength(MAX_STATUSES + 2);
    expect(await createStatus(otherUserId, "Other", null)).toBeDefined();
  });

  it("moves them", async () => {
    const [a, b, c] = [await add("a"), await add("b"), await add("c")];
    await moveStatus(userId, c, a);
    expect(await listTitles(userId)).toEqual(["To do", "c", "a", "b", "Done"]);
    await moveStatus(userId, c, null);
    await moveStatus(otherUserId, b, a);
    expect(await listTitles(userId)).toEqual(["To do", "a", "b", "c", "Done"]);
  });

  it("renames them, and the ends", async () => {
    const id = await add("Doing");
    await renameColumn(userId, id, "In progress");
    await renameColumn(userId, "todo", "Backlog");
    await renameColumn(userId, "done", "Shipped");
    await renameColumn(otherUserId, id, "Mine");
    expect(await listTitles(userId)).toEqual([
      "Backlog",
      "In progress",
      "Shipped",
    ]);
    expect(await listTitles(otherUserId)).toEqual(["To do", "Done"]);
  });

  it("puts the tasks of a deleted one on top of what is to do", async () => {
    const [kept, gone] = [await add("Kept"), await add("Gone")];
    const doing = { userId, doing: true };
    await getDb()
      .insert(tasks)
      .values([
        { userId, title: "new" },
        { userId, title: "moved up", position: -3 },
        { ...doing, title: "first", statusId: gone, position: 1 },
        { ...doing, title: "second", statusId: gone, position: 2 },
        {
          ...doing,
          title: "done",
          statusId: gone,
          completedAt: new Date("2026-12-24T12:00Z"),
        },
        { ...doing, title: "other", statusId: kept, position: 1 },
      ]);

    await deleteStatus(otherUserId, gone);
    expect(await listTitles(userId)).toContain("Gone");
    await deleteStatus(userId, gone);

    expect(await listTitles(userId)).toEqual(["To do", "Kept", "Done"]);
    const board = await listBoardTasks(
      userId,
      null,
      "2026-12-18",
      "Europe/Zurich",
    );
    const show = (statusId: string | null) =>
      board
        .filter((task) => !task.completedAt && task.statusId === statusId)
        .map(({ title }) => title);
    expect(show(null)).toEqual(["first", "second", "moved up", "new"]);
    expect(show(kept)).toEqual(["other"]);
    const rows = await getDb().select().from(tasks);
    expect(rows.every(({ doing, statusId }) => doing === !!statusId)).toBe(
      true,
    );
  });
});
