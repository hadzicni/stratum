import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { listPages } from "@/db/pages/page-queries";
import { trashPage } from "@/db/pages/page-trash";
import { movePage } from "@/db/pages/page-tree";
import { createPage } from "@/db/pages/pages";
import { user } from "@/db/schema";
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
