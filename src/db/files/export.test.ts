import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeEach, expect, it } from "vitest";

import { getDb } from "@/db";
import { saveBirthDate } from "@/db/account/account";
import { countExported, getExportedData } from "@/db/files/export";
import { addFile } from "@/db/files/files";
import { createPageTask } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import { trashPage } from "@/db/pages/page-trash";
import { createPage } from "@/db/pages/pages";
import { user } from "@/db/schema";
import { createTask, deleteTasks } from "@/db/tasks/tasks";
import { toArchiveResponse } from "@/lib/files/archive-response";
import { createArchive } from "@/lib/markdown/archive";

let userId: string;
let otherUserId: string;

const input = (title: string) => ({
  title,
  notes: null,
  steps: [],
  dueDate: null,
  repeat: null,
  listId: null,
});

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

it("has what is visible, and nothing of others or from the trash", async () => {
  const blockId = "b0000000-0000-4000-8000-000000000009";
  const pageId = (await createPage(userId, { parentId: null, title: "Kept" }))!;
  await createPageTask(userId, { pageId, blockId }, input("In the page"));
  const trashedId = (await createPage(userId, { parentId: null }))!;
  await createPageTask(
    userId,
    { pageId: trashedId, blockId: "b0000000-0000-4000-8000-000000000008" },
    input("Trashed with its page"),
  );
  await trashPage(userId, trashedId);
  const { id } = await createTask(userId, input("Deleted"));
  await deleteTasks(userId, [id]);
  await createPage(otherUserId, { parentId: null, title: "Other" });
  await createTask(otherUserId, input("Other"));
  await saveBirthDate(userId, "1990-05-17");
  await saveBirthDate(otherUserId, "1988-02-29");

  const data = await getExportedData(userId);

  expect(data.pages.map(({ title }) => title)).toEqual(["Kept"]);
  expect(data.tasks.map(({ title }) => title)).toEqual(["In the page"]);
  expect(data.shownTasks.get(blockId)?.title).toBe("In the page");
  expect(data.birthDate).toBe("1990-05-17");
  expect(await countExported(userId)).toEqual({ pages: 1, tasks: 1 });
});

it("has the files of the pages, but none of someone else", async () => {
  const data = new TextEncoder().encode("Hello");
  const own = (await addFile(userId, { name: "own.txt", data }))!;
  await addFile(userId, { name: "unused.txt", data });
  const foreign = (await addFile(otherUserId, { name: "foreign.txt", data }))!;
  const pageId = (await createPage(userId, { parentId: null, title: "A" }))!;
  const block = ({ id, name }: typeof own) => ({
    type: "file",
    attrs: { id, name, size: 5 },
  });
  await savePageContent(userId, pageId, {
    baseRevision: 0,
    content: { type: "doc", content: [block(own), block(foreign)] },
    text: "",
  });

  const response = toArchiveResponse(
    userId,
    "a.zip",
    createArchive(await getExportedData(userId)),
  );

  const archive = unzipSync(new Uint8Array(await response.arrayBuffer()));
  expect(
    Object.entries(archive).map(([path, bytes]) => [path, strFromU8(bytes)]),
  ).toEqual([
    ["pages/A.md", "# A\n\n[own.txt](../files/own.txt)\n\nforeign.txt\n"],
    ["files/own.txt", "Hello"],
  ]);
});
