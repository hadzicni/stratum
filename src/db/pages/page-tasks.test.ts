import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { getPage } from "@/db/pages/page-queries";
import { createPageTask, listPageTasks } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import {
  deletePageForever,
  restorePage,
  trashPage,
} from "@/db/pages/page-trash";
import { createPage } from "@/db/pages/pages";
import { tasks, user } from "@/db/schema";
import {
  listCompletedTasks,
  listTasks,
  listTasksOfDays,
  searchTasks,
} from "@/db/tasks/task-queries";
import {
  completeTask,
  createTask,
  deleteTasks,
  reopenTask,
} from "@/db/tasks/tasks";
import type { TaskInput } from "@/lib/tasks/task-input";

const TODAY = "2026-12-24";
const ONE = "00000000-0000-4000-8000-000000000001";
const TWO = "00000000-0000-4000-8000-000000000002";

let userId: string;
let otherUserId: string;
let page: string;

const input = (values: Partial<TaskInput>): TaskInput => ({
  title: "a",
  notes: null,
  dueDate: TODAY,
  repeat: null,
  listId: null,
  ...values,
});

const add = async (
  title: string,
  blockId: string,
  values: Partial<TaskInput> = {},
) =>
  (await createPageTask(
    userId,
    { pageId: page, blockId },
    input({ title, ...values }),
  ))!;

/** Saves a page that consists of the given task blocks. */
async function write(pageId: string, ...blocks: string[]) {
  const { revision } = (await getPage(userId, pageId))!;
  return savePageContent(userId, pageId, {
    baseRevision: revision,
    content: {
      type: "doc",
      content: [
        ...blocks.map((id) => ({ type: "task", attrs: { id, text: "" } })),
        // Makes every save different.
        { type: "paragraph", content: [{ type: "text", text: `${revision}` }] },
      ],
    },
    text: "",
  });
}

// The open tasks up to a day, and those completed on it.
const listTodayTasks = (userId: string, today: string, timeZone: string) =>
  listTasksOfDays(userId, { from: today, to: today }, today, timeZone);

const today = async () =>
  (await listTodayTasks(userId, TODAY, "UTC")).map(({ title }) => title);

const shown = async (...blocks: string[]) =>
  (await listPageTasks(userId, page, blocks)).map((task) => [
    task.title,
    task.dueDate,
    task.completedAt !== null,
  ]);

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
  page = (await createPage(userId, { title: "Trip", parentId: null }))!;
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("links to tasks", () => {
  const link = async (id: string) => {
    const { revision } = (await getPage(userId, page))!;
    return savePageContent(userId, page, {
      baseRevision: revision,
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: `${revision}` },
              { type: "taskMention", attrs: { id, title: "" } },
            ],
          },
        ],
      },
      text: "",
    });
  };

  it("leave the task where it is, and tell when there is a new one", async () => {
    const { id } = await createTask(userId, input({ title: "pack" }));
    expect(await link(id)).toMatchObject({ tasksChanged: true });
    expect(await link(id)).not.toHaveProperty("tasksChanged");
    const [task] = await listTasks(userId, [id]);
    expect(task).toMatchObject({ title: "pack", page: null });
  });

  it("only find the tasks of the user that are not deleted", async () => {
    const { id } = await createTask(userId, input({}));
    expect(await listTasks(otherUserId, [id])).toEqual([]);
    expect(await listTasks(userId, [])).toEqual([]);
    await deleteTasks(userId, [id]);
    expect(await listTasks(userId, [id])).toEqual([]);
  });
});

describe("tasks in pages", () => {
  it("appear in the views together with their page", async () => {
    await add("pack", ONE);
    const [task] = await listTodayTasks(userId, TODAY, "UTC");
    expect(task.title).toBe("pack");
    expect(task.page).toEqual({ id: page, title: "Trip", icon: null });
    const [found] = await searchTasks(userId, ["pack"], "UTC", 10);
    expect(found.page?.id).toBe(page);
  });

  it("follow their block when it is removed and comes back", async () => {
    await add("one", ONE);
    await add("two", TWO);
    expect(await write(page, ONE, TWO)).toMatchObject({ tasksChanged: true });
    expect(await today()).toEqual(["one", "two"]);

    expect(await write(page, TWO)).toMatchObject({ tasksChanged: true });
    expect(await today()).toEqual(["two"]);

    await write(page, TWO, ONE);
    expect(await today()).toEqual(["one", "two"]);

    expect(await write(page, ONE, TWO)).not.toHaveProperty("tasksChanged");
  });

  it("stay deleted if the user deleted them somewhere else", async () => {
    const { id } = await add("one", ONE);
    await write(page, ONE);
    await deleteTasks(userId, [id]);
    await write(page, ONE);
    expect(await today()).toEqual([]);
    const [task] = await listPageTasks(userId, page, [ONE]);
    expect(task.deletedAt).not.toBeNull();
  });

  it("move to another page with their block", async () => {
    const other = (await createPage(userId, { title: "B", parentId: null }))!;
    await add("one", ONE);
    await write(page, ONE);

    // Cut from one page, then pasted into the other.
    await write(page);
    await write(other, ONE);
    let [task] = await listTodayTasks(userId, TODAY, "UTC");
    expect(task.page?.id).toBe(other);

    // The other way around, the page it is pasted into is saved first.
    await write(page, ONE);
    await write(other);
    [task] = await listTodayTasks(userId, TODAY, "UTC");
    expect(task.page?.id).toBe(page);
  });

  it("show the open one of a repeating task", async () => {
    const { id } = await add("water", ONE, { repeat: "daily" });
    await write(page, ONE);
    await completeTask(userId, id, TODAY);
    expect(await shown(ONE)).toEqual([["water", "2026-12-25", false]]);

    await reopenTask(userId, id);
    expect(await shown(ONE)).toEqual([["water", TODAY, false]]);

    await completeTask(userId, id, TODAY);
    await write(page);
    expect(await listCompletedTasks(userId, "UTC", 10)).toHaveLength(1);
    expect(await getDb().$count(tasks, eq(tasks.userId, userId))).toBe(2);
    await write(page, ONE);
    expect(await shown(ONE)).toEqual([["water", "2026-12-25", false]]);
  });

  it("show a completed task as long as nothing else is open", async () => {
    const { id } = await add("one", ONE);
    await completeTask(userId, id, TODAY);
    expect(await shown(ONE)).toEqual([["one", TODAY, true]]);
  });

  it("go to the trash and back with their page", async () => {
    await add("one", ONE);
    await write(page, ONE);
    await trashPage(userId, page);
    expect(await today()).toEqual([]);
    expect(await shown(ONE)).toEqual([["one", TODAY, false]]);

    await restorePage(userId, page);
    expect(await today()).toEqual(["one"]);

    await trashPage(userId, page);
    await deletePageForever(userId, page);
    expect(await getDb().$count(tasks)).toBe(0);
  });

  it("cannot be created in a page that is gone", async () => {
    await trashPage(userId, page);
    const block = { pageId: page, blockId: ONE };
    expect(await createPageTask(userId, block, input({}))).toBeNull();
  });
});

describe("access by another user", () => {
  it("does not show, create or change tasks of a page", async () => {
    const block = { pageId: page, blockId: ONE };
    await add("one", ONE);
    expect(await createPageTask(otherUserId, block, input({}))).toBeNull();
    expect(await listPageTasks(otherUserId, page, [ONE])).toEqual([]);

    const theirs = (await createPage(otherUserId, { parentId: null }))!;
    const save = (baseRevision: number, content: object[]) =>
      savePageContent(otherUserId, theirs, {
        baseRevision,
        content: { type: "doc", content },
        text: "",
      });
    await save(0, [{ type: "task", attrs: { id: ONE, text: "" } }]);
    await save(1, [{ type: "paragraph" }]);
    const [task] = await listTodayTasks(userId, TODAY, "UTC");
    expect(task.page?.id).toBe(page);
  });

  it("cannot put a task into a page across users in the database", async () => {
    await expect(
      getDb().insert(tasks).values({
        userId: otherUserId,
        title: "a",
        dueDate: TODAY,
        pageId: page,
      }),
    ).rejects.toThrow();
  });
});
