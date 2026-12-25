import { afterAll, beforeEach, expect, it } from "vitest";

import { getDb } from "@/db/index";
import { user } from "@/db/schema";
import {
  createList,
  deleteList,
  listLists,
  moveList,
  setListIcon,
} from "@/db/tasks/lists";

let userId: string;
let otherUserId: string;

const listNames = async (owner = userId) =>
  (await listLists(owner)).map(({ name }) => name).join(" ");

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

it("puts a new list after the others", async () => {
  await createList(userId, "Work");
  const home = await createList(userId, "Home");
  await createList(userId, "Garden");
  await deleteList(userId, home);
  await createList(userId, "Books");
  expect(await listNames()).toBe("Work Garden Books");
});

it("moves a list before another one or to the end", async () => {
  const a = await createList(userId, "a");
  await createList(userId, "b");
  const c = await createList(userId, "c");
  await moveList(userId, c, a);
  expect(await listNames()).toBe("c a b");
  await moveList(userId, c, null);
  expect(await listNames()).toBe("a b c");
  await createList(userId, "d");
  expect(await listNames()).toBe("a b c d");
});

it("changes the icon of a list", async () => {
  const id = await createList(userId, "Home");
  expect(await listLists(userId)).toMatchObject([{ icon: null }]);
  await setListIcon(userId, id, "home");
  expect(await listLists(userId)).toMatchObject([{ icon: "home" }]);
  await setListIcon(userId, id, null);
  expect(await listLists(userId)).toMatchObject([{ icon: null }]);
});

it("leaves the lists of another user alone", async () => {
  const a = await createList(userId, "a");
  const b = await createList(userId, "b");
  const other = await createList(otherUserId, "other");
  await moveList(otherUserId, b, a);
  await moveList(otherUserId, other, a);
  await setListIcon(otherUserId, a, "home");
  expect(await listNames()).toBe("a b");
  expect(await listNames(otherUserId)).toBe("other");
  expect(await listLists(userId)).toMatchObject([{ icon: null }, {}]);
});
