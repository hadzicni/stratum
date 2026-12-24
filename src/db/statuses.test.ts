import { afterAll, beforeEach, expect, it } from "vitest";

import { getDb } from "./index";
import { statuses, user } from "./schema";
import { createFirstStatus, listColumns } from "./statuses";

let userId: string;
let otherUserId: string;

const listTitles = async (owner: string) =>
  (await listColumns(owner)).map(({ title }) => title);

beforeEach(async () => {
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { name: "User", email: "user@example.com" },
      { name: "Other", email: "other@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
});

afterAll(async () => {
  await getDb().$client.end();
});

it("lists the statuses of a user in their order, between the ends", async () => {
  await getDb()
    .insert(statuses)
    .values([
      { userId, title: "Review", position: 2 },
      { userId, title: "Doing", position: 1 },
      { userId: otherUserId, title: "Secret", position: 1 },
    ]);
  expect(await listTitles(userId)).toEqual([
    "To do",
    "Doing",
    "Review",
    "Done",
  ]);
});

it("starts with one status", async () => {
  expect(await listTitles(userId)).toEqual(["To do", "Done"]);
  await createFirstStatus(userId);
  expect(await listTitles(userId)).toEqual(["To do", "Doing", "Done"]);
});
