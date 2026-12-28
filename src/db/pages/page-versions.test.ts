import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { getPage } from "@/db/pages/page-queries";
import { createPageTask, listPageTasks } from "@/db/pages/page-tasks";
import { restoreVersion, savePageContent } from "@/db/pages/page-text";
import { trashPage } from "@/db/pages/page-trash";
import {
  deleteOldVersions,
  getVersion,
  listVersions,
} from "@/db/pages/page-versions";
import { createPage } from "@/db/pages/pages";
import { pages, pageVersions, tasks, user } from "@/db/schema";
import { parsePageContent } from "@/lib/editor/content";
import { KEEP_ALL_DAYS, KEEP_DAYS } from "@/lib/pages/page-versions";

let userId: string;
let otherUserId: string;
let pageId: string;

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
  pageId = (await createPage(userId, { title: "Page", parentId: null }))!;
});

afterAll(async () => {
  await getDb().$client.end();
});

const paragraph = (text: string) => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
});

/** Writes the page anew, with a task for each block that is given. */
async function write(text: string, blockIds: string[] = []) {
  const result = parsePageContent(
    JSON.stringify({
      type: "doc",
      content: [
        paragraph(text),
        ...blockIds.map((id) => ({ type: "task", attrs: { id, text: "" } })),
      ],
    }),
  );
  if ("error" in result) {
    throw new Error(result.error);
  }
  const { revision } = (await getPage(userId, pageId))!;
  const saved = await savePageContent(userId, pageId, {
    baseRevision: revision,
    ...result,
  });
  expect(saved.status).toBe("saved");
}

/** Lets time go by for the page and its versions. */
async function wait(time: string) {
  const span = sql`${time}::interval`;
  await getDb()
    .update(pages)
    .set({
      createdAt: sql`${pages.createdAt} - ${span}`,
      editedAt: sql`${pages.editedAt} - ${span}`,
    });
  await getDb()
    .update(pageVersions)
    .set({
      editedAt: sql`${pageVersions.editedAt} - ${span}`,
      keptAt: sql`${pageVersions.keptAt} - ${span}`,
    });
}

const readText = async () => (await getPage(userId, pageId))!.contentText;

/** The texts of all versions, the latest first. */
const listTexts = async () =>
  Promise.all(
    (await listVersions(userId, pageId)).map(async ({ id }) => {
      const { content } = (await getVersion(userId, pageId, id))!;
      return content.content?.[0].content?.[0].text ?? "";
    }),
  );

describe("savePageContent", () => {
  it("keeps the text from before now and then", async () => {
    await write("one");
    await write("two");
    // The page is new.
    expect(await listTexts()).toEqual([]);

    await wait("1 day");
    await write("three");
    await write("four");
    expect(await listTexts()).toEqual(["two"]);

    await wait("11 minutes");
    await write("five");
    await write("six");
    expect(await listTexts()).toEqual(["four", "two"]);
  });

  it("says when the page was last like that, and how many words it had", async () => {
    await write("one two three");
    await wait("1 day");
    const { editedAt } = (await getPage(userId, pageId))!;
    await write("four");
    expect(await listVersions(userId, pageId)).toEqual([
      { id: expect.any(String), words: 3, editedAt },
    ]);
  });

  it("always keeps a text before much of it goes", async () => {
    const long = "word ".repeat(100).trim();
    await write(long);
    await write("");
    expect(await listTexts()).toEqual([long]);
  });

  it("does not keep an empty text", async () => {
    await write("");
    await wait("1 day");
    await write("one");
    expect(await listTexts()).toEqual([]);
  });
});

describe("getVersion", () => {
  it("shows versions to nobody else, and only with their page", async () => {
    await write("one");
    await wait("1 day");
    await write("two");
    const [{ id }] = await listVersions(userId, pageId);
    const other = (await createPage(userId, { title: "", parentId: null }))!;
    expect(await listVersions(otherUserId, pageId)).toEqual([]);
    expect(await getVersion(otherUserId, pageId, id)).toBeUndefined();
    expect(await getVersion(userId, other, id)).toBeUndefined();
    expect(await restoreVersion(otherUserId, pageId, id)).toBeNull();
    expect(await restoreVersion(userId, other, id)).toBeNull();
    expect(await readText()).toBe("two");
  });
});

describe("restoreVersion", () => {
  it("brings a text back and keeps the one from before", async () => {
    await write("one");
    await wait("1 day");
    await write("two");
    const { revision } = (await getPage(userId, pageId))!;
    const [{ id }] = await listVersions(userId, pageId);

    const keptId = await restoreVersion(userId, pageId, id);
    expect(await getPage(userId, pageId)).toMatchObject({
      contentText: "one",
      revision: revision + 1,
    });
    // Although another one was kept just before.
    expect(await listTexts()).toEqual(["two", "one"]);

    await restoreVersion(userId, pageId, keptId!);
    expect(await readText()).toBe("two");
  });

  it("brings the tasks back that were deleted with their text", async () => {
    const [kept, lost] = [crypto.randomUUID(), crypto.randomUUID()];
    for (const blockId of [kept, lost]) {
      await createPageTask(
        userId,
        { pageId, blockId },
        {
          title: "Task",
          notes: null,
          dueDate: null,
          repeat: null,
          listId: null,
        },
      );
    }
    await write("one", [kept, lost]);
    await wait("1 day");
    await write("two");
    const listOpen = async () =>
      (await listPageTasks(userId, pageId, []))
        .filter(({ deletedAt }) => !deletedAt)
        .map(({ blockId }) => blockId);
    expect(await listOpen()).toEqual([]);

    // Deleted for good, so there is nothing that its block could show.
    await getDb().delete(tasks).where(eq(tasks.blockId, lost));
    const [{ id }] = await listVersions(userId, pageId);
    await restoreVersion(userId, pageId, id);
    expect(await listOpen()).toEqual([kept]);
    const { content } = (await getPage(userId, pageId))!;
    expect(content!.content).toHaveLength(2);
  });

  it("does not change a page in the trash", async () => {
    await write("one");
    await wait("1 day");
    await write("two");
    const [{ id }] = await listVersions(userId, pageId);
    await trashPage(userId, pageId);
    expect(await restoreVersion(userId, pageId, id)).toBeNull();
    expect(await readText()).toBe("two");
  });
});

describe("deleteOldVersions", () => {
  const add = (text: string, editedAt: string, keptDaysAgo: number) =>
    getDb()
      .insert(pageVersions)
      .values({
        pageId,
        userId,
        content: { type: "doc", content: [paragraph(text)] },
        words: 1,
        editedAt: new Date(editedAt),
        keptAt: sql`now() - make_interval(days => ${keptDaysAgo})`,
      });

  it("leaves the last one of each day, and none after some weeks", async () => {
    const old = KEEP_ALL_DAYS + 1;
    await add("too old", "2026-01-01T08:00Z", KEEP_DAYS + 1);
    await add("morning", "2026-01-02T08:00Z", old);
    await add("evening", "2026-01-02T20:00Z", old);
    await add("next day", "2026-01-03T08:00Z", old);
    await add("new", "2026-01-04T08:00Z", 1);
    await add("newer", "2026-01-04T09:00Z", 1);
    expect(await deleteOldVersions()).toBe(2);
    expect(await listTexts()).toEqual(["newer", "new", "next day", "evening"]);
    expect(await deleteOldVersions()).toBe(0);
  });
});
