import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { getPage } from "@/db/pages/page-queries";
import { savePageContent } from "@/db/pages/page-text";
import { trashPage } from "@/db/pages/page-trash";
import {
  createPage,
  LOCKED,
  renamePage,
  setPageDisplay,
} from "@/db/pages/pages";
import { user } from "@/db/schema";

let userId: string;
let otherUserId: string;

const add = async (title: string, parentId: string | null = null) =>
  (await createPage(userId, { title, parentId }))!;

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

describe("savePageContent", () => {
  const write = (text: string) => ({
    text,
    content: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    },
  });

  it("counts the revisions and keeps the words for the search", async () => {
    const id = await add("a");
    expect(
      await savePageContent(userId, id, { baseRevision: 0, ...write("one") }),
    ).toEqual({ status: "saved", revision: 1 });
    expect(
      await savePageContent(userId, id, { baseRevision: 1, ...write("two") }),
    ).toEqual({ status: "saved", revision: 2 });
    expect(await getPage(userId, id)).toMatchObject({
      content: write("two").content,
      contentText: "two",
      revision: 2,
    });
  });

  it("does not overwrite a newer revision", async () => {
    const id = await add("a");
    const results = await Promise.all(
      ["one", "two"].map((text) =>
        savePageContent(userId, id, { baseRevision: 0, ...write(text) }),
      ),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([
      "conflict",
      "saved",
    ]);
    const page = await getPage(userId, id);
    expect(results).toContainEqual({
      status: "conflict",
      revision: 1,
      content: page!.content,
    });
  });

  it("accepts the same content again after a lost answer", async () => {
    const id = await add("a");
    await savePageContent(userId, id, { baseRevision: 0, ...write("one") });
    expect(
      await savePageContent(userId, id, { baseRevision: 0, ...write("one") }),
    ).toEqual({ status: "saved", revision: 1 });
  });

  it("does not change a page that is locked", async () => {
    const id = await add("a");
    await setPageDisplay(otherUserId, id, { isLocked: true });
    expect(await getPage(userId, id)).toMatchObject({ isLocked: false });
    await setPageDisplay(userId, id, { isLocked: true });
    const change = { baseRevision: 0, ...write("one") };
    expect(await savePageContent(userId, id, change)).toEqual(LOCKED);
    // From the field above the text. In a menu, the user wants to rename it.
    expect(await renamePage(userId, id, "b", "a")).toEqual(LOCKED);
    expect(await renamePage(userId, id, "b")).toEqual({ status: "saved" });

    await setPageDisplay(userId, id, { isLocked: false });
    expect(await savePageContent(userId, id, change)).toMatchObject({
      status: "saved",
    });
  });

  it("does not change pages in the trash or of another user", async () => {
    const id = await add("a");
    const change = { baseRevision: 0, ...write("one") };
    expect(await savePageContent(otherUserId, id, change)).toEqual({
      status: "missing",
    });
    await trashPage(userId, id);
    expect(await savePageContent(userId, id, change)).toEqual({
      status: "missing",
    });
    expect(await getPage(userId, id)).toMatchObject({ content: null });
  });
});
