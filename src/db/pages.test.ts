import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  buildPageTree,
  type PageNode,
  type PageTree,
} from "@/lib/pages/page-tree";

import { getDb } from "./index";
import { duplicatePage } from "./page-copies";
import { createPageTask } from "./page-tasks";
import {
  createPage,
  deletePageForever,
  getPage,
  listBacklinks,
  listEditsInside,
  listInside,
  listLinkedPages,
  listPages,
  listTrash,
  movePage,
  renamePage,
  restorePage,
  savePageContent,
  searchPages,
  setPageFavorite,
  setPageCover,
  setPageIcon,
  trashPage,
} from "./pages";
import { pages, user } from "./schema";
import { applyTemplate } from "./templates";

let userId: string;
let otherUserId: string;

const add = async (title: string, parentId: string | null = null) =>
  (await createPage(userId, { title, parentId }))!;

/** Writes a tree as text, such as "a(a1 a2) b". */
const print = (tree: PageTree<PageNode>[]): string =>
  tree
    .map(({ title, children }) =>
      children.length > 0 ? `${title}(${print(children)})` : title,
    )
    .join(" ");

const printTree = async (id = userId) =>
  print(buildPageTree(await listPages(id)));

const trash = async (id = userId) =>
  (await listTrash(id, "UTC")).map((page) => [page.title, page.pagesInside]);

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

describe("createPage", () => {
  it("adds pages at the end, nested to any depth", async () => {
    const a = await add("a");
    await add("b");
    let parent = await add("a1", a);
    await add("a2", a);
    for (let depth = 2; depth < 12; depth++) {
      parent = await add(`${depth}`, parent);
    }
    expect(await printTree()).toBe(
      "a(a1(2(3(4(5(6(7(8(9(10(11)))))))))) a2) b",
    );
  });

  it("does not create a page in a missing or deleted page", async () => {
    const a = await add("a");
    await trashPage(userId, a);
    expect(await createPage(userId, { parentId: a })).toBeNull();
    expect(
      await createPage(userId, { parentId: crypto.randomUUID() }),
    ).toBeNull();
  });
});

describe("renamePage", () => {
  it("replaces only the title the caller knows", async () => {
    const a = await add("a");
    expect(await renamePage(userId, a, "b", "a")).toEqual({ status: "saved" });
    expect(await renamePage(userId, a, "c", "a")).toEqual({
      status: "conflict",
      title: "b",
    });
    expect((await getPage(userId, a))?.title).toBe("b");
    // Saving the same title twice is not a conflict.
    expect(await renamePage(userId, a, "b", "a")).toEqual({ status: "saved" });
    expect(await renamePage(userId, a, "c")).toEqual({ status: "saved" });
  });

  it("reports a page in the trash as missing", async () => {
    const a = await add("a");
    await trashPage(userId, a);
    expect(await renamePage(userId, a, "b")).toEqual({ status: "missing" });
  });
});

describe("movePage", () => {
  let a: string, b: string, a1: string, a2: string, c: string;

  beforeEach(async () => {
    a = await add("a");
    b = await add("b");
    c = await add("c");
    a1 = await add("a1", a);
    a2 = await add("a2", a);
  });

  const move = (
    id: string,
    parentId: string | null,
    beforeId: string | null = null,
  ) => movePage(userId, id, { parentId, beforeId });

  it("orders pages with the same parent", async () => {
    expect(await move(c, null, a)).toBe(true);
    expect(await printTree()).toBe("c a(a1 a2) b");
    expect(await move(c, null)).toBe(true);
    expect(await printTree()).toBe("a(a1 a2) b c");
    expect(await move(a2, a, a1)).toBe(true);
    expect(await printTree()).toBe("a(a2 a1) b c");
  });

  it("moves a page with everything inside it", async () => {
    expect(await move(a, b)).toBe(true);
    expect(await printTree()).toBe("b(a(a1 a2)) c");
    expect(await move(a1, null, b)).toBe(true);
    expect(await printTree()).toBe("a1 b(a(a2)) c");
  });

  it("refuses to move a page into itself", async () => {
    await move(b, a1);
    expect(await move(a, a)).toBe(false);
    expect(await move(a, a1)).toBe(false);
    expect(await move(a, b)).toBe(false);
    expect(await move(a, null, a)).toBe(false);
    expect(await printTree()).toBe("a(a1(b) a2) c");
  });

  it("refuses a target that does not exist there", async () => {
    expect(await move(c, a, b)).toBe(false);
    expect(await move(c, crypto.randomUUID())).toBe(false);
    await trashPage(userId, b);
    expect(await move(c, b)).toBe(false);
    expect(await move(b, a)).toBe(false);
    expect(await printTree()).toBe("a(a1 a2) c");
  });

  it("never nests two pages inside each other", async () => {
    const results = await Promise.all([move(a, b), move(b, a)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await listPages(userId)).toHaveLength(5);
    expect(await printTree()).toMatch(/^(a\(a1 a2 b\)|b\(a\(a1 a2\)\)) c$/);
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

describe("trash", () => {
  it("takes the pages inside along and restores them", async () => {
    const a = await add("a");
    const a1 = await add("a1", a);
    await add("a1x", a1);
    await add("b");
    await trashPage(userId, a);
    expect(await printTree()).toBe("b");
    expect(await trash()).toEqual([["a", 2]]);

    await restorePage(userId, a);
    expect(await printTree()).toBe("a(a1(a1x)) b");
    expect(await trash()).toEqual([]);
  });

  it("keeps pages apart that were deleted before", async () => {
    const a = await add("a");
    const a1 = await add("a1", a);
    await add("a2", a);
    await trashPage(userId, a1);
    await trashPage(userId, a);
    expect(await trash()).toEqual([
      ["a", 1],
      ["a1", 0],
    ]);
    await restorePage(userId, a);
    expect(await printTree()).toBe("a(a2)");
    await restorePage(userId, a1);
    expect(await printTree()).toBe("a(a1 a2)");
  });

  it("restores a page to the top level if its parent is deleted", async () => {
    const a = await add("a");
    const a1 = await add("a1", a);
    await trashPage(userId, a1);
    await trashPage(userId, a);
    await restorePage(userId, a1);
    expect(await printTree()).toBe("a1");
  });

  it("deletes for good only what was deleted together", async () => {
    const a = await add("a");
    const a1 = await add("a1", a);
    await add("a2", a);
    await trashPage(userId, a1);

    await deletePageForever(userId, a);
    expect(await printTree()).toBe("a(a2)");

    await trashPage(userId, a);
    await deletePageForever(userId, a);
    expect(await trash()).toEqual([["a1", 0]]);
    expect(await getDb().select().from(pages)).toHaveLength(1);
  });
});

describe("page details", () => {
  it("stores the icon and favorite", async () => {
    const a = await add("a");
    await setPageIcon(userId, a, "stone");
    await setPageFavorite(userId, a, true);
    expect(await listPages(userId)).toMatchObject([
      { icon: "stone", favoritedAt: expect.any(Date) },
    ]);
    await setPageIcon(userId, a, null);
    await setPageFavorite(userId, a, false);
    expect(await listPages(userId)).toMatchObject([
      { icon: null, favoritedAt: null },
    ]);
  });
});

describe("the last edit", () => {
  const LONG_AGO = new Date("2026-01-01T12:00:00Z");
  let id: string;

  beforeEach(async () => {
    id = await add("Trip");
    await getDb().update(pages).set({ editedAt: LONG_AGO });
  });

  const wasEdited = async (change: Promise<unknown>) => {
    await change;
    return (await getPage(userId, id))!.editedAt! > LONG_AGO;
  };

  it("is a new title, icon or text", async () => {
    expect(await wasEdited(renamePage(userId, id, "Journey"))).toBe(true);
    await getDb().update(pages).set({ editedAt: LONG_AGO });
    expect(await wasEdited(setPageIcon(userId, id, "luggage"))).toBe(true);
    await getDb().update(pages).set({ editedAt: LONG_AGO });
    const text = { content: { type: "doc" }, text: "", baseRevision: 0 };
    expect(await wasEdited(savePageContent(userId, id, text))).toBe(true);
  });

  it("is nothing that leaves the page as it was", async () => {
    const other = await add("Other");
    expect(await wasEdited(renamePage(userId, id, "Trip"))).toBe(false);
    expect(await wasEdited(setPageIcon(userId, id, null))).toBe(false);
    expect(await wasEdited(setPageFavorite(userId, id, true))).toBe(false);
    const target = { parentId: other, beforeId: null };
    expect(await wasEdited(movePage(userId, id, target))).toBe(false);
    expect(await wasEdited(trashPage(userId, id))).toBe(false);
    expect(await wasEdited(restorePage(userId, id))).toBe(false);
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

describe("access by another user", () => {
  it("does not see or change a page", async () => {
    const a = await add("a");
    const b = await add("b");
    const before = await getDb().select().from(pages).orderBy(pages.title);

    expect(await listPages(otherUserId)).toEqual([]);
    expect(await getPage(otherUserId, a)).toBeUndefined();
    expect(await createPage(otherUserId, { parentId: a })).toBeNull();
    expect(await renamePage(otherUserId, a, "x")).toEqual({
      status: "missing",
    });
    await setPageIcon(otherUserId, a, "stone");
    await setPageCover(otherUserId, a, null);
    await setPageFavorite(otherUserId, a, true);
    expect(
      await movePage(otherUserId, a, { parentId: b, beforeId: null }),
    ).toBe(false);
    const own = (await createPage(otherUserId, { parentId: null }))!;
    expect(
      await movePage(otherUserId, own, { parentId: a, beforeId: null }),
    ).toBe(false);
    expect(
      await movePage(otherUserId, own, { parentId: null, beforeId: a }),
    ).toBe(false);
    await trashPage(otherUserId, a);
    await deletePageForever(otherUserId, own);
    await getDb().delete(pages).where(eq(pages.id, own));

    expect(await getDb().select().from(pages).orderBy(pages.title)).toEqual(
      before,
    );
  });

  it("does not see, restore or delete a page in the trash", async () => {
    const a = await add("a");
    await trashPage(userId, a);
    expect(await trash(otherUserId)).toEqual([]);
    await restorePage(otherUserId, a);
    await deletePageForever(otherUserId, a);
    expect(await trash()).toEqual([["a", 0]]);
  });

  it("cannot be nested across users in the database", async () => {
    const a = await add("a");
    await expect(
      getDb().insert(pages).values({ userId: otherUserId, parentId: a }),
    ).rejects.toThrow();
  });
});

describe("folders", () => {
  const addFolder = async (title: string, parentId: string | null = null) =>
    (await createPage(userId, { title, parentId, isFolder: true }))!;
  const content = { type: "doc", content: [{ type: "paragraph" }] };

  it("hold pages and other folders", async () => {
    const work = await addFolder("Work");
    const plans = await addFolder("Plans", work);
    const page = await add("Page");

    expect(
      await movePage(userId, page, { parentId: plans, beforeId: null }),
    ).toBe(true);
    // Not into itself, as with pages.
    expect(
      await movePage(userId, work, { parentId: plans, beforeId: null }),
    ).toBe(false);
    expect(await printTree()).toBe("Work(Plans(Page))");
    expect(
      (await listPages(userId)).map(({ title, isFolder }) => [title, isFolder]),
    ).toEqual(
      expect.arrayContaining([
        ["Work", true],
        ["Plans", true],
        ["Page", false],
      ]),
    );
    expect(await listInside(userId, work, 5)).toMatchObject([{ id: plans }]);
    expect(await listInside(otherUserId, work, 5)).toEqual([]);
  });

  it("have no text and no tasks", async () => {
    const id = await addFolder("Work");

    expect(
      await savePageContent(userId, id, { baseRevision: 0, content, text: "" }),
    ).toEqual({ status: "missing" });
    expect(
      await createPageTask(
        userId,
        { pageId: id, blockId: crypto.randomUUID() },
        {
          title: "Task",
          notes: "",
          dueDate: null,
          repeat: null,
          listId: null,
        },
      ),
    ).toBeNull();
    expect(
      await applyTemplate(userId, id, { title: "Week", icon: null, content }),
    ).toBe(false);
  });

  it("take what is inside them to the trash and back", async () => {
    const work = await addFolder("Work");
    await add("Page", await addFolder("Plans", work));
    await trashPage(userId, work);

    // Only pages are counted.
    expect(await trash()).toEqual([["Work", 1]]);
    await restorePage(userId, work);
    expect(await printTree()).toBe("Work(Plans(Page))");
  });

  it("stay folders in a copy", async () => {
    const work = await addFolder("Work");
    await add("Page", work);
    const copy = await duplicatePage(userId, work, "2026-12-24");

    expect(await printTree()).toBe("Work(Page) Work (copy)(Page)");
    expect(await getPage(userId, copy!)).toMatchObject({ isFolder: true });
  });
});
