import type { JSONContent } from "@tiptap/core";
import { toNotes } from "@/lib/tasks/notes";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { inParts } from "@/db/in-parts";
import { duplicatePage } from "@/db/pages/page-copies";
import { getPage, listBacklinks, listPages } from "@/db/pages/page-queries";
import { createPageTask, listPageTasks } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import { trashPage } from "@/db/pages/page-trash";
import { createPage, setPageFavorite } from "@/db/pages/pages";
import { tasks, user } from "@/db/schema";
import { deleteTasks } from "@/db/tasks/tasks";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import type { TaskInput } from "@/lib/tasks/task-input";

const TODAY = "2026-12-24";
const ONE = "00000000-0000-4000-8000-000000000001";
const TWO = "00000000-0000-4000-8000-000000000002";

let userId: string;
let otherUserId: string;

const add = async (title: string, parentId: string | null = null) =>
  (await createPage(userId, { title, parentId }))!;

const addTask = async (
  pageId: string,
  blockId: string,
  input: Partial<TaskInput>,
) =>
  (await createPageTask(
    userId,
    { pageId, blockId },
    {
      title: "a",
      notes: null,
      dueDate: null,
      repeat: null,
      listId: null,
      ...input,
    },
  ))!;

const block = (id: string) => ({ type: "task", attrs: { id, text: "" } });
const link = (id: string) => ({
  type: "paragraph",
  content: [{ type: "pageMention", attrs: { id, title: "" } }],
});
const write = (id: string, ...content: JSONContent[]) =>
  savePageContent(userId, id, {
    baseRevision: 0,
    content: { type: "doc", content },
    text: "some words",
  });

/** Lists pages as "title" or "parent/title", in their order. */
const list = async () => {
  const all = await listPages(userId);
  return all.map(({ title, parentId }) => {
    const parent = all.find(({ id }) => id === parentId);
    return parent ? `${parent.title}/${title}` : title;
  });
};

beforeEach(async () => {
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { firstName: "User", lastName: "Name", email: "user@example.com" },
      { firstName: "Other", lastName: "Name", email: "other@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("duplicatePage", () => {
  it("copies more tasks than fit into one statement", async () => {
    const id = await add("Moving");
    const rows = Array.from({ length: 5500 }, (_, index) => ({
      userId,
      pageId: id,
      blockId: crypto.randomUUID() as string,
      title: `Box ${index}`,
    }));
    for (const part of inParts(rows)) {
      await getDb().insert(tasks).values(part);
    }
    await write(id, ...rows.map(({ blockId }) => block(blockId)));
    const copy = (await duplicatePage(userId, id, TODAY))!;
    expect(await getDb().$count(tasks, eq(tasks.pageId, copy))).toBe(5500);
  });

  it("copies the pages inside and lies after the original", async () => {
    const trip = await add("trip");
    await add("last");
    await add("one", trip);
    const two = await add("two", trip);
    const trashed = await add("trashed", trip);
    await trashPage(userId, trashed);
    await setPageFavorite(userId, trip, true);
    await write(two, link(trip));

    const copy = (await duplicatePage(userId, trip, TODAY))!;
    const titles = await list();
    expect(titles.filter((title) => !title.includes("/"))).toEqual([
      "trip",
      "trip (copy)",
      "last",
    ]);
    expect(titles).toContain("trip (copy)/one");
    expect(titles).toContain("trip (copy)/two");
    expect(titles).not.toContain("trip (copy)/trashed");
    expect(await getPage(userId, copy)).toMatchObject({ favoritedAt: null });

    // Links between the pages lead to the copies.
    const [backlink] = await listBacklinks(userId, copy);
    expect(backlink.parentId).toBe(copy);
    expect(await getPage(userId, backlink.id)).toMatchObject({
      contentText: "some words",
    });
  });

  it("copies tasks as new ones that are still to do", async () => {
    const page = await add("trip");
    const task = await addTask(page, ONE, {
      title: "pack",
      notes: toNotes("warm"),
      dueDate: "2026-12-01",
      repeat: "weekly",
    });
    const deleted = await addTask(page, TWO, { title: "gone" });
    await write(page, block(ONE), block(TWO));
    await deleteTasks(userId, [deleted.id]);

    const copy = (await duplicatePage(userId, page, TODAY))!;
    const { content } = (await getPage(userId, copy))!;
    const blocks = getTaskIds(content);
    expect(blocks).toHaveLength(1);
    expect(blocks).not.toContain(ONE);
    const copies = await listPageTasks(userId, copy, blocks);
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({
      title: "pack",
      notes: toNotes("warm"),
      dueDate: TODAY,
      repeat: null,
      blockId: blocks[0],
    });
    expect(copies[0].id).not.toBe(task.id);
    expect((await listPageTasks(userId, page, [ONE]))[0].id).toBe(task.id);
  });

  it("only copies pages of the user that are not in the trash", async () => {
    const page = await add("trip");
    expect(await duplicatePage(otherUserId, page, TODAY)).toBeNull();
    await trashPage(userId, page);
    expect(await duplicatePage(userId, page, TODAY)).toBeNull();
  });
});
