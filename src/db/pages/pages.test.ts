import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { duplicatePage } from "@/db/pages/page-copies";
import { getPage, listInside, listPages } from "@/db/pages/page-queries";
import { createPageTask } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import {
  deletePageForever,
  listTrash,
  restorePage,
  trashPage,
} from "@/db/pages/page-trash";
import { movePage } from "@/db/pages/page-tree";
import {
  createPage,
  renamePage,
  setPageFavorite,
  setPageCover,
  setPageIcon,
} from "@/db/pages/pages";
import { applyTemplate } from "@/db/pages/templates";
import { pages, user } from "@/db/schema";
import {
  buildPageTree,
  type PageNode,
  type PageTree,
} from "@/lib/pages/page-tree";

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
          notes: null,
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
