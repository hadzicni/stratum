import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { getPage, listPages } from "@/db/pages/page-queries";
import { createPageTask } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import { trashPage } from "@/db/pages/page-trash";
import { movePage } from "@/db/pages/page-tree";
import { createPage, renamePage } from "@/db/pages/pages";
import {
  createProject,
  deleteOldProjects,
  deleteProject,
  listProjects,
  restoreProject,
  setProjectCompleted,
  setProjectIcon,
  updateProject,
} from "@/db/projects/projects";
import { pages, projects, tasks, user } from "@/db/schema";
import { changeTasks, restoreTasks } from "@/db/tasks/task-changes";
import { countTasksByProject, listBoardTasks } from "@/db/tasks/task-queries";
import {
  completeTask,
  createTask,
  duplicateTask,
  updateTask,
} from "@/db/tasks/tasks";
import type { TaskInput } from "@/lib/tasks/task-input";

const TODAY = "2026-12-24";
const ZURICH = "Europe/Zurich";
const BLOCK = "b0000000-0000-4000-8000-000000000001";

let userId: string;
let otherUserId: string;

const project = (name: string, values = {}) => ({
  name,
  icon: null,
  startDate: null,
  endDate: null,
  ...values,
});
const input = (values: Partial<TaskInput> = {}): TaskInput => ({
  title: "Pack",
  notes: null,
  dueDate: null,
  repeat: null,
  listId: null,
  ...values,
});
const find = async (id: string) =>
  (await listProjects(userId)).find((project) => project.id === id);
const findTask = async (id: string) =>
  (await getDb().select().from(tasks).where(eq(tasks.id, id)))[0];
const names = async (owner = userId) =>
  (await listProjects(owner)).map(({ name }) => name);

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

describe("projects", () => {
  it("are listed by their end, and completed ones last", async () => {
    await createProject(userId, project("open end"));
    await createProject(userId, project("later", { endDate: "2027-03-01" }));
    const done = await createProject(
      userId,
      project("done", { endDate: "2026-12-01" }),
    );
    await createProject(userId, project("soon", { endDate: "2027-01-01" }));
    await setProjectCompleted(userId, done, true);
    expect(await names()).toEqual(["soon", "later", "open end", "done"]);

    await setProjectCompleted(userId, done, false);
    expect((await names())[0]).toBe("done");
  });

  it("have a page that takes over the name and the icon", async () => {
    const id = await createProject(userId, project("Move"));
    await updateProject(userId, id, project("Move house"));
    await setProjectIcon(userId, id, "home");
    const { pageId } = (await find(id))!;
    expect(await getPage(userId, pageId)).toMatchObject({
      title: "Move house",
      icon: "home",
      projectId: id,
    });
    expect(await listPages(userId)).toMatchObject([{ projectId: id }]);
  });

  it("start with an icon, which also changes with the name", async () => {
    const id = await createProject(userId, project("Move", { icon: "home" }));
    const { pageId } = (await find(id))!;
    expect(await find(id)).toMatchObject({ icon: "home" });
    expect(await getPage(userId, pageId)).toMatchObject({ icon: "home" });
    await updateProject(userId, id, project("Trip"));
    expect(await find(id)).toMatchObject({ name: "Trip", icon: null });
    expect(await getPage(userId, pageId)).toMatchObject({
      title: "Trip",
      icon: null,
    });
  });

  it("keep their page where it is", async () => {
    const id = await createProject(userId, project("Move"));
    const { pageId } = (await find(id))!;
    const other = (await createPage(userId, { parentId: null }))!;
    await trashPage(userId, pageId);
    await renamePage(userId, pageId, "Other");
    await movePage(userId, pageId, { parentId: other, beforeId: null });
    expect(await getPage(userId, pageId)).toMatchObject({
      title: "Move",
      parentId: null,
      deletedAt: null,
    });
  });

  it("cannot end before they start", async () => {
    await expect(
      createProject(
        userId,
        project("Back", { startDate: TODAY, endDate: "2026-12-23" }),
      ),
    ).rejects.toThrow();
  });
});

describe("tasks of a project", () => {
  it("are on its board, whatever their list is, and are counted", async () => {
    const id = await createProject(userId, project("Move"));
    const { id: a } = await createTask(userId, input({ projectId: id }));
    await createTask(userId, input({ projectId: id }));
    await createTask(userId, input());
    await completeTask(userId, a, TODAY);
    expect(
      await listBoardTasks(userId, { projectId: id }, "2000-01-01", ZURICH),
    ).toHaveLength(2);
    expect(await countTasksByProject(userId)).toEqual(
      new Map([[id, { open: 1, done: 1 }]]),
    );
  });

  it("keep it unless something else is said, also in a copy and when they repeat", async () => {
    const id = await createProject(userId, project("Move"));
    const { id: a } = await createTask(
      userId,
      input({ projectId: id, dueDate: TODAY, repeat: "daily" }),
    );
    await updateTask(userId, a, input({ dueDate: TODAY, repeat: "daily" }));
    await duplicateTask(userId, a, TODAY);
    await completeTask(userId, a, TODAY);
    const all = await getDb().select().from(tasks);
    expect(all).toHaveLength(3);
    expect(all.every(({ projectId }) => projectId === id)).toBe(true);

    await updateTask(userId, a, input({ projectId: null }));
    expect((await findTask(a)).projectId).toBeNull();
  });

  it("belong to it because they are in its notes", async () => {
    const id = await createProject(userId, project("Move"));
    const other = await createProject(userId, project("Trip"));
    const { pageId } = (await find(id))!;
    const task = (await createPageTask(
      userId,
      { pageId, blockId: BLOCK },
      input(),
    ))!;
    expect(task.projectId).toBe(id);

    await updateTask(userId, task.id, input({ projectId: other }));
    expect((await findTask(task.id)).projectId).toBe(id);
    expect(
      await changeTasks(userId, [task.id], { projectId: null }, TODAY),
    ).toMatchObject({ before: [] });
    expect((await findTask(task.id)).projectId).toBe(id);
  });

  it("belong to it once their block is moved into its notes", async () => {
    const id = await createProject(userId, project("Move"));
    const { pageId } = (await find(id))!;
    const from = (await createPage(userId, { parentId: null }))!;
    const task = (await createPageTask(
      userId,
      { pageId: from, blockId: BLOCK },
      input(),
    ))!;
    expect(task.projectId).toBeNull();
    const content = {
      type: "doc",
      content: [{ type: "task", attrs: { id: BLOCK, text: "" } }],
    };
    await savePageContent(userId, pageId, {
      baseRevision: 0,
      content,
      text: "",
    });
    expect(await findTask(task.id)).toMatchObject({ pageId, projectId: id });
  });

  it("change it together, and get the one from before back", async () => {
    const id = await createProject(userId, project("Move"));
    const other = await createProject(userId, project("Trip"));
    const { id: a } = await createTask(userId, input({ projectId: other }));
    const { id: b } = await createTask(userId, input({ projectId: id }));
    const { before } = await changeTasks(
      userId,
      [a, b],
      { projectId: id },
      TODAY,
    );
    expect(before).toMatchObject([{ id: a, projectId: other }]);
    expect((await findTask(a)).projectId).toBe(id);
    await restoreTasks(userId, before, TODAY);
    expect((await findTask(a)).projectId).toBe(other);
  });
});

describe("deleting a project", () => {
  it("keeps its tasks and notes, and can be undone", async () => {
    const id = await createProject(userId, project("Move"));
    const other = await createProject(userId, project("Trip"));
    const { pageId } = (await find(id))!;
    const { id: a } = await createTask(userId, input({ projectId: id }));
    const { id: b } = await createTask(userId, input({ projectId: id }));
    await createPage(userId, { parentId: pageId, title: "Quotes" });

    await deleteProject(userId, id);
    expect(await names()).toEqual(["Trip"]);
    expect(await findTask(a)).toMatchObject({
      projectId: null,
      deletedAt: null,
    });
    expect(await getPage(userId, pageId)).toMatchObject({
      projectId: null,
      deletedAt: null,
    });

    // Belongs to another one by now.
    await updateTask(userId, b, input({ projectId: other }));
    await restoreProject(userId, id);
    expect(await names()).toEqual(["Move", "Trip"]);
    expect((await findTask(a)).projectId).toBe(id);
    expect((await findTask(b)).projectId).toBe(other);
    expect(await getPage(userId, pageId)).toMatchObject({ projectId: id });
  });

  it("puts notes without anything in them into the trash", async () => {
    const id = await createProject(userId, project("Move"));
    const { pageId } = (await find(id))!;
    await deleteProject(userId, id);
    expect((await getPage(userId, pageId))!.deletedAt).not.toBeNull();
    await restoreProject(userId, id);
    expect((await getPage(userId, pageId))!.deletedAt).toBeNull();
  });

  it("forgets it for good once it can no longer be undone", async () => {
    const id = await createProject(userId, project("Move"));
    const next = await createProject(userId, project("Trip"));
    await deleteProject(userId, id);
    await getDb()
      .update(projects)
      .set({ deletedAt: new Date(Date.now() - 2 * 86_400_000) })
      .where(eq(projects.id, id));
    await deleteProject(userId, next);
    expect(await deleteOldProjects()).toBe(1);
    expect(await getDb().select({ id: projects.id }).from(projects)).toEqual([
      { id: next },
    ]);
    expect(await getDb().$count(pages)).toBe(2);
  });
});

it("is not seen, used or changed by another user", async () => {
  const id = await createProject(userId, project("Move"));
  const { id: taskId } = await createTask(userId, input({ projectId: id }));
  const { pageId } = (await find(id))!;

  expect(await names(otherUserId)).toEqual([]);
  expect(await countTasksByProject(otherUserId)).toEqual(new Map());
  expect(
    await listBoardTasks(otherUserId, { projectId: id }, TODAY, ZURICH),
  ).toEqual([]);
  expect(await getPage(otherUserId, pageId)).toBeUndefined();

  await updateProject(otherUserId, id, project("x"));
  await setProjectIcon(otherUserId, id, "home");
  await setProjectCompleted(otherUserId, id, true);
  await deleteProject(otherUserId, id);
  expect(await find(id)).toMatchObject({
    name: "Move",
    icon: null,
    completedAt: null,
  });
  expect(await getPage(userId, pageId)).toMatchObject({
    title: "Move",
    icon: null,
  });
  expect((await findTask(taskId)).projectId).toBe(id);

  const theirs = await createTask(otherUserId, input({ projectId: id }));
  expect((await findTask(theirs.id)).projectId).toBeNull();
  await changeTasks(otherUserId, [theirs.id], { projectId: id }, TODAY);
  expect((await findTask(theirs.id)).projectId).toBeNull();

  await deleteProject(userId, id);
  await restoreProject(otherUserId, id);
  expect(await names()).toEqual([]);
});
