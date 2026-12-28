import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import {
  getPage,
  listBacklinks,
  listEditsInside,
  listLinkedPages,
  searchPages,
} from "@/db/pages/page-queries";
import { savePageContent } from "@/db/pages/page-text";
import { trashPage } from "@/db/pages/page-trash";
import { createPage } from "@/db/pages/pages";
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

describe("listBacklinks and listLinkedPages", () => {
  const link = (id: string, page: string, baseRevision = 0) => {
    const content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "pageMention", attrs: { id: page, title: "" } }],
        },
      ],
    };
    return savePageContent(userId, id, { baseRevision, content, text: "" });
  };
  const listTitles = async (id: string, user = userId) =>
    (await listBacklinks(user, id)).map(({ title }) => title);

  it("lists the pages that link to a page", async () => {
    const target = await add("target");
    const [b, a, itself] = [await add("B"), await add("a"), target];
    await link(b, target);
    await link(a, target);
    await link(itself, target);
    expect(await listTitles(target)).toEqual(["a", "B"]);
    expect(await listTitles(target, otherUserId)).toEqual([]);

    await trashPage(userId, a);
    await link(b, a, 1);
    expect(await listTitles(target)).toEqual([]);
  });

  it("lists linked pages with those in the trash", async () => {
    const [kept, trashed] = [await add("kept"), await add("trashed")];
    await trashPage(userId, trashed);
    const ids = [kept, trashed, crypto.randomUUID()];
    const linked = await listLinkedPages(userId, ids);
    expect(linked).toHaveLength(2);
    expect(linked).toEqual(
      expect.arrayContaining([
        {
          id: kept,
          isFolder: false,
          title: "kept",
          icon: null,
          trashed: false,
        },
        {
          id: trashed,
          isFolder: false,
          title: "trashed",
          icon: null,
          trashed: true,
        },
      ]),
    );
    expect(await listLinkedPages(otherUserId, ids)).toEqual([]);
    expect(await listLinkedPages(userId, [])).toEqual([]);
  });
});

describe("searchPages", () => {
  const write = async (title: string, text: string) => {
    const id = await add(title);
    await savePageContent(userId, id, {
      baseRevision: 0,
      content: { type: "doc", content: [] },
      text,
    });
    return id;
  };
  const search = async (...words: string[]) =>
    (await searchPages(userId, words, 10)).map(({ title }) => title);

  it("needs every word in the title or text, titles first", async () => {
    await write("Attic", "The roof leaks.");
    await write("Roof terrace", "Larch boards");
    await write("Lisbon", "Five days");
    expect(await search("ROOF")).toEqual(["Roof terrace", "Attic"]);
    await write("Old roof", "");
    expect(await search("ROOF")).toEqual(["Old roof", "Roof terrace", "Attic"]);
    expect(await search("roof", "larch")).toEqual(["Roof terrace"]);
    expect(await search("%")).toEqual([]);
    expect(await search()).toEqual([]);
  });

  it("shows the text around the first match, from a whole word on", async () => {
    await write("Long", `${"before ".repeat(20)}needle ${"after ".repeat(40)}`);
    const [{ excerpt }] = await searchPages(userId, ["needle"], 10);
    expect(excerpt).toMatch(/^…(before )+needle (after )+/);
    expect(excerpt.length).toBeLessThanOrEqual(161);
  });

  it("leaves out the trash and other users", async () => {
    const id = await write("Roof", "");
    expect(await searchPages(otherUserId, ["roof"], 10)).toEqual([]);
    await trashPage(userId, id);
    expect(await search("roof")).toEqual([]);
  });
});

it("lists the last edits of the pages in a folder", async () => {
  const folder = (await createPage(userId, {
    title: "Trips",
    parentId: null,
    isFolder: true,
  }))!;
  const norway = await add("Norway", folder);
  await add("Fjords", norway);
  await trashPage(userId, await add("Deleted", folder));
  await createPage(userId, { parentId: folder, isFolder: true });
  const edits = await listEditsInside(userId, folder);
  const { editedAt } = (await getPage(userId, norway))!;
  expect([...edits]).toEqual([[norway, editedAt]]);
  expect(await listEditsInside(otherUserId, folder)).toEqual(new Map());
});
