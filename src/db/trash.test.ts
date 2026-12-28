import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { getPage } from "@/db/pages/page-queries";
import { createPageTask } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import { listTrash, restorePage, trashPage } from "@/db/pages/page-trash";
import { createPage } from "@/db/pages/pages";
import { pages, tasks, user } from "@/db/schema";
import { listTasks } from "@/db/tasks/task-queries";
import { createTask, deleteTasks, restoreTask } from "@/db/tasks/tasks";
import {
  deleteExpiredTrash,
  deleteTaskForever,
  doesTrashExpire,
  emptyTrash,
  listTrashedTasks,
  setTrashExpires,
} from "@/db/trash";
import { TRASH_DAYS } from "@/lib/pages/trash-days";

const BLOCK = "00000000-0000-4000-8000-000000000001";

let userId: string;
let otherUserId: string;

const input = (title: string) => ({
  title,
  notes: null,
  dueDate: null,
  repeat: null,
  listId: null,
});
const add = async (title: string, owner = userId) =>
  (await createTask(owner, input(title))).id;
const addPage = async (title: string, parentId: string | null = null) =>
  (await createPage(userId, { title, parentId }))!;
const titles = async (owner = userId) =>
  (await listTrashedTasks(owner, "UTC")).map(({ title }) => title);

/** Saves a page that consists of the given task blocks. */
async function write(pageId: string, ...blocks: string[]) {
  const { revision } = (await getPage(userId, pageId))!;
  return savePageContent(userId, pageId, {
    baseRevision: revision,
    text: "",
    content: {
      type: "doc",
      content: [
        ...blocks.map((id) => ({ type: "task", attrs: { id, text: "" } })),
        { type: "paragraph" },
      ],
    },
  });
}

/** Adds a page with one task written in it. */
async function addPageWithTask() {
  const page = await addPage("Page");
  const block = { pageId: page, blockId: BLOCK };
  const { id } = (await createPageTask(userId, block, input("In a page")))!;
  await write(page, BLOCK);
  return { page, id };
}

beforeEach(async () => {
  await getDb().delete(user);
  [{ id: userId }, { id: otherUserId }] = await getDb()
    .insert(user)
    .values([
      { firstName: "A", lastName: "A", email: "a@example.com" },
      { firstName: "B", lastName: "B", email: "b@example.com" },
    ])
    .returning({ id: user.id });
});

afterAll(() => getDb().$client.end());

describe("deleted tasks", () => {
  it("are listed latest first, with the day in the time zone", async () => {
    const first = await add("first");
    const second = await add("second");
    await add("kept");
    await deleteTasks(userId, [first]);
    await deleteTasks(userId, [second]);
    expect(await titles()).toEqual(["second", "first"]);

    await getDb()
      .update(tasks)
      .set({ deletedAt: new Date("2026-12-24T23:30:00Z") })
      .where(eq(tasks.id, first));
    const listed = await listTrashedTasks(userId, "Europe/Zurich");
    expect(listed.find(({ id }) => id === first)?.deletedOn).toBe("2026-12-25");
  });

  it("stay however long ago that was", async () => {
    const old = await add("old");
    await deleteTasks(userId, [old]);
    await getDb()
      .update(tasks)
      .set({ deletedAt: new Date(0) });
    await deleteTasks(userId, [await add("new")]);
    expect(await titles()).toEqual(["new", "old"]);
  });

  it("are only seen and changed by their user", async () => {
    const id = await add("a");
    await deleteTasks(userId, [id]);
    expect(await titles(otherUserId)).toEqual([]);
    await deleteTaskForever(otherUserId, id);
    await emptyTrash(otherUserId);
    expect(await titles()).toEqual(["a"]);
  });

  it("are left out while their page is in the trash", async () => {
    const { page, id } = await addPageWithTask();
    await deleteTasks(userId, [id]);
    expect(await titles()).toEqual(["In a page"]);
    await trashPage(userId, page);
    expect(await titles()).toEqual([]);
    await restorePage(userId, page);
    expect(await titles()).toEqual(["In a page"]);
  });
});

describe("restoring a task of a page", () => {
  it("keeps it there if the page still shows it", async () => {
    const { page, id } = await addPageWithTask();
    await deleteTasks(userId, [id]);
    await restoreTask(userId, id);
    const [task] = await listTasks(userId, [id]);
    expect(task.page?.id).toBe(page);
  });

  it("takes it out of a page without its block, until that comes back", async () => {
    const { page, id } = await addPageWithTask();
    await write(page);
    expect(await titles()).toEqual(["In a page"]);

    await restoreTask(userId, id);
    let [task] = await listTasks(userId, [id]);
    expect(task.page).toBeNull();

    await write(page, BLOCK);
    [task] = await listTasks(userId, [id]);
    expect(task.page?.id).toBe(page);
  });
});

describe("deleting for good", () => {
  it("only deletes a task that is in the trash", async () => {
    const id = await add("a");
    await deleteTaskForever(userId, id);
    expect(await getDb().$count(tasks)).toBe(1);
    await deleteTasks(userId, [id]);
    await deleteTaskForever(userId, id);
    expect(await getDb().$count(tasks)).toBe(0);
  });

  it("empties the trash and keeps everything else", async () => {
    const { page } = await addPageWithTask();
    await trashPage(userId, page);
    await deleteTasks(userId, [await add("deleted")]);
    await add("kept");
    const parent = await addPage("Parent");
    const child = await addPage("Child", parent);
    // Cannot happen in the app, but must never cost a page that is still there.
    await getDb()
      .update(pages)
      .set({ deletedAt: new Date() })
      .where(eq(pages.id, parent));
    await deleteTasks(otherUserId, [await add("theirs", otherUserId)]);

    await emptyTrash(userId);

    expect(await listTrash(userId, "UTC")).toEqual([]);
    expect(await titles()).toEqual([]);
    expect(await titles(otherUserId)).toEqual(["theirs"]);
    const left = await getDb().select().from(tasks);
    expect(left.map(({ title }) => title).sort()).toEqual(["kept", "theirs"]);
    expect(await getPage(userId, child)).toMatchObject({ parentId: null });
  });

  it("only deletes what is old, for those who want that", async () => {
    const DAY_MS = 86_400_000;
    const old = new Date(Date.now() - (TRASH_DAYS + 1) * DAY_MS);
    const recent = new Date(Date.now() - (TRASH_DAYS - 1) * DAY_MS);
    const parent = await addPage("Old");
    const child = await addPage("Recent", parent);
    for (const [id, deletedAt] of [
      [parent, old],
      [child, recent],
    ] as const) {
      await getDb().update(pages).set({ deletedAt }).where(eq(pages.id, id));
    }
    await getDb()
      .insert(tasks)
      .values(
        [userId, otherUserId].flatMap((userId) => [
          { userId, title: "old", deletedAt: old },
          { userId, title: "recent", deletedAt: recent },
        ]),
      );
    expect(await deleteExpiredTrash()).toBe(0);
    expect(await titles()).toEqual(["recent", "old"]);

    await setTrashExpires(userId, true);
    expect(await doesTrashExpire(userId)).toBe(true);
    expect(await deleteExpiredTrash()).toBe(1);
    expect(await titles()).toEqual(["recent"]);
    expect(await titles(otherUserId)).toEqual(["recent", "old"]);
    const trash = await listTrash(userId, "UTC");
    expect(trash.map(({ title }) => title)).toEqual(["Recent"]);
    expect(await deleteExpiredTrash()).toBe(0);
  });
});
