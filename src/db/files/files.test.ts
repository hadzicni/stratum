import { eq, sql } from "drizzle-orm";
import {
  createTask,
  deleteTasks,
  restoreTask,
  updateTask,
} from "@/db/tasks/tasks";
import { listTasks } from "@/db/tasks/task-queries";
import { afterAll, beforeEach, expect, it } from "vitest";

import { getDb } from "@/db";
import {
  addFile,
  deleteUnusedFiles,
  findFile,
  getUsedBytes,
  KEPT_FOR_DAYS,
  listFiles,
  readFile,
} from "@/db/files/files";
import { duplicatePage } from "@/db/pages/page-copies";
import { getPage } from "@/db/pages/page-queries";
import { savePageContent } from "@/db/pages/page-text";
import {
  deletePageForever,
  restorePage,
  trashPage,
} from "@/db/pages/page-trash";
import { createPage, setPageCover } from "@/db/pages/pages";
import { applyTemplate, getTemplate, saveTemplate } from "@/db/pages/templates";
import { files, pages, pageVersions, templates, user } from "@/db/schema";
import { parsePageContent } from "@/lib/editor/content";
import { MAX_ACCOUNT_BYTES, MAX_FILE_BYTES } from "@/lib/files/files";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0xd, 0xa, 0x1a, 0xa, 1]);
const TEXT = new TextEncoder().encode("<svg onload='alert(1)' />");

let userId: string;
let otherUserId: string;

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

const add = async (name = "photo.png", data = PNG, owner = userId) =>
  (await addFile(owner, { name, data }))!;

/** Writes a page that shows the given files as images, or nothing. */
async function write(pageId: string, ids: string[], owner = userId) {
  const result = parsePageContent(
    JSON.stringify({
      type: "doc",
      content: [
        { type: "paragraph" },
        ...ids.map((id, index) =>
          index % 2 === 0
            ? {
                type: "image",
                attrs: {
                  id,
                  alt: "",
                  width: 100,
                  naturalWidth: 4,
                  naturalHeight: 3,
                },
              }
            : { type: "file", attrs: { id, name: "a.txt", size: 3 } },
        ),
      ],
    }),
  );
  if ("error" in result) {
    throw new Error(result.error);
  }
  const { revision } = (await getPage(owner, pageId))!;
  const saved = await savePageContent(owner, pageId, {
    baseRevision: revision,
    ...result,
  });
  expect(saved.status).toBe("saved");
}

const addPage = async (owner = userId) =>
  (await createPage(owner, { title: "Page", parentId: null }))!;

/** Lets days go by for the files that no page has. */
const wait = (days: number) =>
  getDb()
    .update(files)
    .set({
      unusedSince: sql`${files.unusedSince} - make_interval(days => ${days})`,
    });

/** Cleans up now and again after the time that an unused file stays. */
async function cleanUpLater() {
  await deleteUnusedFiles();
  await wait(KEPT_FOR_DAYS + 1);
  return deleteUnusedFiles();
}

it("stores files with what they are", async () => {
  const photo = await add();
  expect(photo).toMatchObject({
    name: "photo.png",
    type: "image/png",
    size: 9,
  });
  // The name says nothing.
  const vector = await add("photo.png", TEXT);
  expect(vector.type).toBeNull();
  expect(await findFile(userId, photo.id)).toEqual(photo);
  expect(await readFile(userId, photo.id)).toEqual(PNG);
  expect(await readFile(userId, vector.id)).toEqual(TEXT);
});

it("shows files to nobody else", async () => {
  const { id } = await add();
  const other = await add("other.png", PNG, otherUserId);
  expect(await findFile(otherUserId, id)).toBeUndefined();
  expect(await readFile(otherUserId, id)).toBeNull();
  expect(await listFiles(userId, [id, other.id])).toEqual([
    expect.objectContaining({ id }),
  ]);
  expect(await getUsedBytes(otherUserId)).toBe(9);
});

it("refuses one that is too large", async () => {
  await add("large.bin", new Uint8Array(MAX_FILE_BYTES));
  await expect(
    add("larger.bin", new Uint8Array(MAX_FILE_BYTES + 1)),
  ).rejects.toThrow();
  expect(await getUsedBytes(userId)).toBe(MAX_FILE_BYTES);
});

it("leaves no more room than there is, also for several at once", async () => {
  const large = new Uint8Array(MAX_FILE_BYTES);
  const count = MAX_ACCOUNT_BYTES / MAX_FILE_BYTES;
  // Copied in the database, since sending all of them would take long.
  const { id } = await add("large.bin", large);
  await getDb().execute(sql`
    insert into files (user_id, name, data)
    select user_id, name, data from files, generate_series(1, ${count - 3}::int)
    where id = ${id}`);
  const added = await Promise.all(
    ["a", "b", "c", "d"].map((name) => addFile(userId, { name, data: large })),
  );
  expect(added.filter(Boolean)).toHaveLength(2);
  expect(await getUsedBytes(userId)).toBe(MAX_ACCOUNT_BYTES);
  expect(await addFile(userId, { name: "one", data: PNG })).toBeNull();
  // Others have their own room.
  expect(await addFile(otherUserId, { name: "one", data: PNG })).not.toBeNull();
}, 30_000);

it("deletes a file some days after no page has it anymore", async () => {
  const [first, second] = [await add(), await add("a.txt", TEXT)];
  const page = await addPage();
  await write(page, [first.id, second.id]);
  expect(await cleanUpLater()).toBe(0);

  await write(page, [first.id]);
  await deleteUnusedFiles();
  await wait(KEPT_FOR_DAYS - 1);
  expect(await deleteUnusedFiles()).toBe(0);
  // "Undo" brings it back, and it is as new.
  await write(page, [first.id, second.id]);
  expect(await cleanUpLater()).toBe(0);

  await write(page, [first.id]);
  expect(await cleanUpLater()).toBe(1);
  expect(await findFile(userId, second.id)).toBeUndefined();
  expect(await findFile(userId, first.id)).toBeDefined();
});

it("deletes a file that never came into a page", async () => {
  await add();
  expect(await deleteUnusedFiles()).toBe(0);
  expect(await cleanUpLater()).toBe(1);
});

it("keeps the files of a page in the trash until that is gone", async () => {
  const { id } = await add();
  const page = await addPage();
  await write(page, [id]);
  await trashPage(userId, page);
  expect(await cleanUpLater()).toBe(0);
  await restorePage(userId, page);
  await trashPage(userId, page);
  await deletePageForever(userId, page);
  expect(await cleanUpLater()).toBe(1);
});

it("keeps the files of a task until that is gone", async () => {
  const [mine, theirs] = [
    await add(),
    await add("other.png", PNG, otherUserId),
  ];
  const { id } = await createTask(userId, {
    title: "Pack",
    notes: null,
    dueDate: null,
    repeat: null,
    listId: null,
    // The name is the one that was stored, and nobody gets the file of someone else.
    files: [{ ...mine, name: "../a" }, theirs],
  });
  const [task] = await listTasks(userId, [id]);
  expect(task.files).toEqual([mine]);
  await deleteTasks(userId, [id]);
  expect(await cleanUpLater()).toBe(1);
  expect(await findFile(userId, mine.id)).toBeDefined();

  await restoreTask(userId, id);
  await updateTask(userId, id, { files: [] });
  expect(await cleanUpLater()).toBe(1);
  expect(await findFile(userId, mine.id)).toBeUndefined();
});

it("keeps the files of an earlier version for as long as that", async () => {
  const { id } = await add();
  const page = await addPage();
  await write(page, [id]);
  await getDb()
    .update(pages)
    .set({ createdAt: sql`now() - interval '1 day'` });
  await write(page, []);
  expect(await cleanUpLater()).toBe(0);
  await getDb().delete(pageVersions);
  expect(await cleanUpLater()).toBe(1);
});

it("shares files with copies and templates", async () => {
  const { id } = await add();
  const page = await addPage();
  await write(page, [id]);
  const copy = (await duplicatePage(userId, page, "2026-12-25"))!;
  const template = (await saveTemplate(userId, page))!;
  for (const other of [page, copy]) {
    await trashPage(userId, other);
    await deletePageForever(userId, other);
    expect(await cleanUpLater()).toBe(0);
  }

  const next = await addPage();
  await applyTemplate(userId, next, (await getTemplate(userId, template.id))!);
  await getDb().delete(templates).where(eq(templates.id, template.id));
  expect(await cleanUpLater()).toBe(0);
  expect((await getPage(userId, next))!.content!.content).toContainEqual(
    expect.objectContaining({
      type: "image",
      attrs: expect.objectContaining({ id }),
    }),
  );
  expect(await getDb().$count(files)).toBe(1);
});

it("keeps the cover of a page, also for its copy", async () => {
  const { id } = await add();
  const page = await addPage();
  await setPageCover(userId, page, id);
  expect((await getPage(userId, page))!.coverId).toBe(id);
  const copy = (await duplicatePage(userId, page, "2026-12-25"))!;
  await setPageCover(userId, page, null);
  expect(await cleanUpLater()).toBe(0);
  expect((await getPage(userId, copy))!.coverId).toBe(id);
  await setPageCover(userId, copy, null);
  expect(await cleanUpLater()).toBe(1);
});

it("only takes an image of the user as a cover", async () => {
  const page = await addPage();
  const text = await add("a.png", TEXT);
  const other = await add("other.png", PNG, otherUserId);
  for (const { id } of [text, other]) {
    await expect(setPageCover(userId, page, id)).rejects.toThrow();
  }
  await setPageCover(otherUserId, page, other.id);
  expect((await getPage(userId, page))!.coverId).toBeNull();
});

it("does not keep a file for the page of someone else", async () => {
  const { id } = await add();
  await write(await addPage(otherUserId), [id], otherUserId);
  expect(await cleanUpLater()).toBe(1);
});

it("goes with its user", async () => {
  await add();
  await getDb().delete(user).where(eq(user.id, userId));
  expect(await getDb().$count(files)).toBe(0);
});
