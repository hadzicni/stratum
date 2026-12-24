import { afterAll, beforeEach, expect, it } from "vitest";

import { planImport } from "@/lib/markdown/import";
import { parseNewPages } from "@/lib/markdown/new-pages";
import { buildPageTree } from "@/lib/page-tree";

import { importPages } from "./import";
import { getDb } from "./index";
import { createPage, listBacklinks, listPages, searchPages } from "./pages";
import { user } from "./schema";

let userId: string;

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

it("adds pages after the others, which can be found and are linked", async () => {
  await createPage(userId, { parentId: null, title: "Before" });
  const { pages } = await planImport([
    { path: "Trip.md", text: "---\nicon: luggage\n---\n# Trip\n\nBy train" },
    { path: "Trip/Budget.md", text: "# Budget\n\nFor the [trip](../Trip.md)" },
    { path: "Books.md", text: "" },
    { path: "Work/Plan.md", text: "" },
  ]);
  await importPages(userId, (await parseNewPages(pages))!);

  const tree = buildPageTree(await listPages(userId));
  expect(tree.map(({ title }) => title)).toEqual([
    "Before",
    "Books",
    "Trip",
    "Work",
  ]);
  const trip = tree[2];
  expect(tree.map(({ isFolder }) => isFolder)).toEqual([
    false,
    false,
    false,
    true,
  ]);
  expect(trip.icon).toBe("luggage");
  expect(trip.children.map(({ title }) => title)).toEqual(["Budget"]);
  expect((await searchPages(userId, ["train"], 5))[0].id).toBe(trip.id);
  expect(await listBacklinks(userId, trip.id)).toHaveLength(1);
});

it("adds nothing if there is nothing", async () => {
  await importPages(userId, []);
  expect(await listPages(userId)).toEqual([]);
});
