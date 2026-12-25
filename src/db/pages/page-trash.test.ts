import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { listPages } from "@/db/pages/page-queries";
import {
  deletePageForever,
  listTrash,
  restorePage,
  trashPage,
} from "@/db/pages/page-trash";
import { createPage } from "@/db/pages/pages";
import { pages, user } from "@/db/schema";
import {
  buildPageTree,
  type PageNode,
  type PageTree,
} from "@/lib/pages/page-tree";

let userId: string;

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
  [{ id: userId }] = await getDb()
    .insert(user)
    .values({ firstName: "User", lastName: "Name", email: "user@example.com" })
    .returning({ id: user.id });
});

afterAll(async () => {
  await getDb().$client.end();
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
