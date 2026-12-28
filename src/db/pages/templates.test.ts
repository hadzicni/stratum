import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { getPage } from "@/db/pages/page-queries";
import { createPageTask, listPageTasks } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import { createPage, setPageIcon } from "@/db/pages/pages";
import {
  applyTemplate,
  deleteOldTemplates,
  getTemplate,
  listTemplates,
  saveTemplate,
  setTemplateDeleted,
} from "@/db/pages/templates";
import { templates, user } from "@/db/schema";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import { BUILT_IN_TEMPLATES } from "@/lib/pages/templates";

const BLOCK = "00000000-0000-4000-8000-000000000001";

let userId: string;
let otherUserId: string;

const add = async (title: string) =>
  (await createPage(userId, { title, parentId: null }))!;

/** Adds a page with a task. */
async function addWritten(title: string) {
  const id = await add(title);
  await createPageTask(
    userId,
    { pageId: id, blockId: BLOCK },
    {
      title: "pack",
      notes: null,
      dueDate: "2026-12-24",
      repeat: null,
      listId: null,
    },
  );
  await savePageContent(userId, id, {
    baseRevision: 0,
    content: {
      type: "doc",
      content: [{ type: "task", attrs: { id: BLOCK, text: "" } }],
    },
    text: "",
  });
  return id;
}

const listTitles = async (id = userId) =>
  (await listTemplates(id)).map(({ title }) => title);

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

describe("saveTemplate", () => {
  it("keeps the page with its tasks as text", async () => {
    const page = await addWritten("Trip");
    await setPageIcon(userId, page, "luggage");
    const { id } = (await saveTemplate(userId, page))!;
    expect(await getTemplate(userId, id)).toEqual({
      id,
      title: "Trip",
      icon: "luggage",
      content: {
        type: "doc",
        content: [{ type: "task", attrs: { id: null, text: "pack" } }],
      },
    });
    expect(await getTemplate(otherUserId, id)).toBeUndefined();
    expect(await listTitles(otherUserId)).toEqual([]);
  });

  it("replaces the template with the same title, which can be undone", async () => {
    const page = await addWritten("Trip");
    const first = (await saveTemplate(userId, page))!;
    const second = (await saveTemplate(userId, page))!;
    expect(first.replacedId).toBeNull();
    expect(second.replacedId).toBe(first.id);
    expect(await listTitles()).toEqual(["Trip"]);
    await setTemplateDeleted(userId, second.id, true);
    await setTemplateDeleted(userId, first.id, false);
    expect((await listTemplates(userId))[0].id).toBe(first.id);
  });

  it("does not save empty pages or those of others", async () => {
    expect(await saveTemplate(userId, await add("empty"))).toBeNull();
    const page = await addWritten("Trip");
    expect(await saveTemplate(otherUserId, page)).toBeNull();
  });

  it("is only deleted by its user", async () => {
    const { id } = (await saveTemplate(userId, await addWritten("Trip")))!;
    await setTemplateDeleted(otherUserId, id, true);
    expect(await listTitles()).toEqual(["Trip"]);
  });

  it("is gone for good a day after it was deleted", async () => {
    const ids = [];
    for (const title of ["Trip", "Meeting"]) {
      const { id } = (await saveTemplate(userId, await addWritten(title)))!;
      await setTemplateDeleted(userId, id, true);
      ids.push(id);
    }
    await getDb()
      .update(templates)
      .set({ deletedAt: new Date(Date.now() - 2 * 86_400_000) })
      .where(eq(templates.id, ids[0]));
    expect(await deleteOldTemplates()).toBe(1);
    await setTemplateDeleted(userId, ids[1], false);
    expect(await listTitles()).toEqual(["Meeting"]);
  });
});

describe("applyTemplate", () => {
  const [template] = BUILT_IN_TEMPLATES;

  it("fills an empty page and creates its tasks", async () => {
    const id = await add("");
    expect(await applyTemplate(userId, id, template)).toBe(true);
    const page = (await getPage(userId, id))!;
    expect(page).toMatchObject({
      title: template.title,
      icon: template.icon,
      revision: 1,
    });
    expect(page.contentText).toContain("Decisions");
    const tasks = await listPageTasks(userId, id, getTaskIds(page.content));
    expect(tasks.map(({ title, dueDate }) => [title, dueDate])).toEqual([
      ["Send the notes to everyone", null],
    ]);
  });

  it("keeps the title of the page, and never replaces text", async () => {
    const id = await add("Monday");
    expect(await applyTemplate(otherUserId, id, template)).toBe(false);
    expect(await applyTemplate(userId, id, template)).toBe(true);
    expect(await getPage(userId, id)).toMatchObject({ title: "Monday" });
    expect(await applyTemplate(userId, id, template)).toBe(false);
  });
});
