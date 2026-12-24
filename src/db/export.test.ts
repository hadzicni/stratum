import { afterAll, beforeEach, expect, it } from "vitest";

import { saveBirthDate } from "./account";
import { countExported, getExportedData } from "./export";
import { getDb } from "./index";
import { createPageTask } from "./page-tasks";
import { createPage, trashPage } from "./pages";
import { user } from "./schema";
import { createTask, deleteTasks } from "./tasks";

let userId: string;
let otherUserId: string;

const input = (title: string) => ({
  title,
  notes: "",
  steps: [],
  dueDate: null,
  repeat: null,
  listId: null,
});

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

it("has what is visible, and nothing of others or from the trash", async () => {
  const blockId = "b0000000-0000-4000-8000-000000000009";
  const pageId = (await createPage(userId, { parentId: null, title: "Kept" }))!;
  await createPageTask(userId, { pageId, blockId }, input("In the page"));
  const trashedId = (await createPage(userId, { parentId: null }))!;
  await createPageTask(
    userId,
    { pageId: trashedId, blockId: "b0000000-0000-4000-8000-000000000008" },
    input("Trashed with its page"),
  );
  await trashPage(userId, trashedId);
  const { id } = await createTask(userId, input("Deleted"));
  await deleteTasks(userId, [id]);
  await createPage(otherUserId, { parentId: null, title: "Other" });
  await createTask(otherUserId, input("Other"));
  await saveBirthDate(userId, "1990-05-17");
  await saveBirthDate(otherUserId, "1988-02-29");

  const data = await getExportedData(userId);

  expect(data.pages.map(({ title }) => title)).toEqual(["Kept"]);
  expect(data.tasks.map(({ title }) => title)).toEqual(["In the page"]);
  expect(data.shownTasks.get(blockId)?.title).toBe("In the page");
  expect(data.birthDate).toBe("1990-05-17");
  expect(await countExported(userId)).toEqual({ pages: 1, tasks: 1 });
});
