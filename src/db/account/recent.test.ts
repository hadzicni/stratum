import { afterAll, beforeEach, expect, it } from "vitest";

import { listRecent, saveRecent } from "@/db/account/recent";
import { getDb } from "@/db/index";
import { recentItems, user } from "@/db/schema";
import { MAX_RECENT } from "@/lib/recent-item";

let userId: string;
let otherUserId: string;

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

it("lists the latest first, and each item once", async () => {
  for (const item of ["a", "b", "c", "a"]) {
    await saveRecent(userId, item);
  }
  expect(await listRecent(userId)).toEqual(["a", "c", "b"]);
});

it("keeps users apart", async () => {
  await saveRecent(userId, "a");
  await saveRecent(otherUserId, "a");
  await saveRecent(otherUserId, "b");
  expect(await listRecent(userId)).toEqual(["a"]);
  expect(await listRecent(otherUserId)).toEqual(["b", "a"]);
});

it("forgets only the oldest items of the user", async () => {
  const usedAt = (index: number) => new Date(2026, 0, 1, 0, index);
  await getDb()
    .insert(recentItems)
    .values([
      ...Array.from({ length: MAX_RECENT }, (_, index) => ({
        userId,
        item: `item ${index}`,
        usedAt: usedAt(index),
      })),
      { userId: otherUserId, item: "old", usedAt: usedAt(0) },
    ]);
  await saveRecent(userId, "new");

  const recent = await listRecent(userId);
  expect(recent).toHaveLength(MAX_RECENT);
  expect(recent[0]).toBe("new");
  expect(recent.at(-1)).toBe("item 1");
  expect(await getDb().$count(recentItems)).toBe(MAX_RECENT + 1);
  expect(await listRecent(otherUserId)).toEqual(["old"]);
});
