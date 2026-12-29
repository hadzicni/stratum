import { sql } from "drizzle-orm";
import { toNotes } from "@/lib/tasks/notes";
import { afterAll, beforeEach, expect, it } from "vitest";

import { getDb } from "@/db";
import { getExportedData } from "@/db/files/export";
import { addFile } from "@/db/files/files";
import { importData, undoImport } from "@/db/files/import";
import { listDayNotes, openDayNote } from "@/db/pages/day-notes";
import {
  getPage,
  listBacklinks,
  listPages,
  searchPages,
} from "@/db/pages/page-queries";
import { createPageTask } from "@/db/pages/page-tasks";
import { savePageContent } from "@/db/pages/page-text";
import { listTrash, trashPage } from "@/db/pages/page-trash";
import { createPage, setPageCover, setPageDisplay } from "@/db/pages/pages";
import {
  createProject,
  listProjects,
  setProjectCompleted,
} from "@/db/projects/projects";
import { taskDependencies, tasks as tasksTable, user } from "@/db/schema";
import { createList, listLists, setListIcon } from "@/db/tasks/lists";
import {
  changeColumn,
  createFirstStatus,
  createStatus,
  listColumns,
} from "@/db/tasks/statuses";
import { listAllTasks } from "@/db/tasks/task-queries";
import {
  completeTask,
  createTask,
  placeTask,
  updateTask,
} from "@/db/tasks/tasks";
import { addPlannedFiles } from "@/lib/files/import-files";
import { createArchive } from "@/lib/markdown/archive";
import { planImport } from "@/lib/markdown/import";
import { parseNewImport, type NewImport } from "@/lib/markdown/new-import";
import { buildPageTree } from "@/lib/pages/page-tree";
import type { TaskInput } from "@/lib/tasks/task-input";

let userId: string;
let otherUserId: string;

const DAY = "2026-12-24";
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0xd, 0xa, 0x1a, 0xa]);

const nothing: NewImport = {
  pages: [],
  projects: [],
  lists: [],
  statuses: [],
  tasks: [],
};

const input = (title: string, values: Partial<TaskInput> = {}): TaskInput => ({
  title,
  notes: null,
  dueDate: null,
  repeat: null,
  listId: null,
  ...values,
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

/** What a browser does with files, and what the server then does with that. */
async function bring(
  to: string,
  texts: Record<string, string>,
  images: Iterable<string> = [],
) {
  const attachments = new Map(
    [
      ...Object.entries(texts),
      ...[...images].map((path) => [path, PNG] as const),
    ].map(([path, data]) => [
      path,
      {
        name: path.slice(path.lastIndexOf("/") + 1),
        size: data.length,
        read: async () => new Blob([data]),
      },
    ]),
  );
  const plan = await planImport(
    Object.entries(texts)
      .filter(([path]) => path.endsWith(".md"))
      .map(([path, text]) => ({ path, text, attachments })),
  );
  // What the archive has, but no import reads.
  expect(plan.lost.filter(({ what }) => what !== "profile")).toEqual([]);
  const { pages, tasks } = await addPlannedFiles(plan, plan.files, () => {}, {
    upload: async (name, file) =>
      (await addFile(to, {
        name,
        data: new Uint8Array(await file.arrayBuffer()),
      }))!,
    toBlock: async ({ id }) => ({ type: "image", attrs: { id } }),
  });
  const sent = JSON.parse(JSON.stringify({ ...plan, pages, tasks }));
  const data = (await parseNewImport(sent))!;
  return { data, added: await importData(to, data) };
}

it("adds pages after the others, which can be found and are linked", async () => {
  await createPage(userId, { parentId: null, title: "Before" });
  await bring(userId, {
    "Trip.md": "---\nicon: luggage\n---\n# Trip\n\nBy train",
    "Trip/Budget.md": "# Budget\n\nFor the [trip](../Trip.md)",
    "Books.md": "",
    "Work/Plan.md": "",
  });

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
  expect(await importData(userId, nothing)).toEqual({
    listIds: [],
    statusIds: [],
  });
  expect(await listPages(userId)).toEqual([]);
});

/** Fills an account with everything that an import can bring back. */
async function fill(id: string) {
  await createFirstStatus(id);
  const waiting = (await createStatus(id, "Waiting", null))!;
  await changeColumn(id, waiting, { limit: 3 });
  const home = await createList(id, "Home");
  await setListIcon(id, home, "home");
  await createList(id, "Unused");
  const add = async (title: string, values?: Partial<TaskInput>) =>
    (await createTask(id, input(title, values))).id;

  const house = await createProject(id, {
    name: "Move house",
    icon: "home",
    startDate: "2026-11-01",
    endDate: "2027-02-28",
  });
  // Another one with the same name.
  const old = await createProject(id, {
    name: "Move house",
    icon: null,
    startDate: null,
    endDate: null,
  });
  await setProjectCompleted(id, old, true);
  const [{ pageId: notes }] = await listProjects(id);

  const block = (digit: number) =>
    `b0000000-0000-4000-8000-00000000000${digit}`;
  const write = (pageId: string, blocks: object[]) =>
    savePageContent(id, pageId, {
      baseRevision: 0,
      content: { type: "doc", content: blocks },
      text: "",
    });
  const taskBlock = (digit: number, text: string) => ({
    type: "task",
    attrs: { id: block(digit), text },
  });
  const sign = (await createPageTask(
    id,
    { pageId: notes, blockId: block(1) },
    input("Sign", { projectId: house, priority: 2 }),
  ))!.id;
  await write(notes, [taskBlock(1, "Sign")]);
  const trip = (await createPage(id, { parentId: null, title: "Trip" }))!;
  const water = (await createPageTask(
    id,
    { pageId: trip, blockId: block(2) },
    input("Water", {
      dueDate: "2026-01-31",
      dueTime: "08:00",
      repeat: "monthly",
      listId: home,
      notes: toNotes("Twice"),
      steps: [{ id: block(9), title: "Balcony", done: true }],
      files: [(await addFile(id, { name: "plants.png", data: PNG }))!],
    }),
  ))!.id;
  await write(trip, [taskBlock(2, "Water")]);
  const cover = (await addFile(id, { name: "A fjord.png", data: PNG }))!;
  await setPageCover(id, trip, cover.id);
  await setPageDisplay(id, trip, { isWide: true, isLocked: true });
  await completeTask(id, water, "2026-02-01");

  const { id: note } = await openDayNote(id, DAY);
  await write(note, [
    { type: "paragraph", content: [{ type: "text", text: "Snow" }] },
  ]);
  await createPage(id, { parentId: note, title: "Menu" });

  const pack = await add("Pack", { projectId: old, listId: home });
  const same = await add("Pack", { projectId: house });
  const done = await add("Rest");
  await placeTask(id, { id: done, column: waiting });
  await completeTask(id, done, "2026-12-24");
  await placeTask(id, { id: same, column: waiting });
  await updateTask(id, pack, input("Pack", { waitsFor: [same, sign, done] }));
}

/** An export with IDs that only say which ones are the same. */
async function exportAll(id: string) {
  const { texts } = createArchive(await getExportedData(id));
  const ids = new Map<string, string>();
  return Object.fromEntries(
    Object.entries(texts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, text]) => [
        path,
        text.replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, (value) => {
          ids.set(value, ids.get(value) ?? `id ${ids.size}`);
          return ids.get(value)!;
        }),
      ]),
  );
}

it("brings back everything that an export has", async () => {
  await fill(userId);
  const { texts, files } = createArchive(await getExportedData(userId));
  await createFirstStatus(otherUserId);
  await bring(otherUserId, texts, files.values());

  const exported = await exportAll(otherUserId);
  expect(exported).toEqual(await exportAll(userId));
  expect(exported["pages/Trip.md"]).toContain("cover: ../files/A%20fjord.png");
  expect(exported["pages/Trip.md"]).toContain("wide: true\nlocked: true");
  const week = { from: "2026-12-21", to: "2026-12-27" };
  expect(await listDayNotes(otherUserId, week)).toHaveLength(1);
  const tasks = await listAllTasks(otherUserId);
  expect(tasks).toHaveLength(6);
  expect(tasks.flatMap(({ files }) => files)).toMatchObject([
    { name: "plants.png", size: PNG.length, type: "image/png" },
    { name: "plants.png" },
  ]);
  // The next one is on the last day again, and not on the 28th from now on.
  expect(tasks.find(({ dueDate }) => dueDate === "2026-02-28")).toMatchObject({
    repeatStart: "2026-01-31",
  });
});

it("uses the lists and columns that are there, and can be undone", async () => {
  await fill(userId);
  const before = await exportAll(userId);
  const { texts, files } = createArchive(await getExportedData(userId));
  const { data, added } = await bring(
    userId,
    {
      ...texts,
      "lists.json": '[{"name":"Home","icon":null},{"name":"New","icon":null}]',
    },
    files.values(),
  );

  expect(added).toMatchObject({ listIds: [expect.any(String)], statusIds: [] });
  expect(
    (await listLists(userId)).map(({ name, icon }) => [name, icon]),
  ).toEqual([
    ["Home", "home"],
    ["Unused", null],
    ["New", null],
  ]);
  expect(await listColumns(userId)).toHaveLength(4);
  expect(await listAllTasks(userId)).toHaveLength(12);

  const imported = {
    ...added,
    pageIds: data.pages.flatMap(({ id, parentId }) => (parentId ? [] : id)),
    projectIds: data.projects.map(({ id }) => id),
    taskIds: data.tasks.flatMap(({ id, pageId }) => (pageId ? [] : id)),
  };
  // Nobody can undo what someone else did.
  await undoImport(otherUserId, imported);
  expect(await listAllTasks(userId)).toHaveLength(12);

  // All of it or nothing.
  await expect(
    undoImport(userId, { ...imported, taskIds: ["not an ID"] }),
  ).rejects.toThrow();
  expect(await listAllTasks(userId)).toHaveLength(12);
  expect(await listTrash(userId, "UTC")).toEqual([]);

  await undoImport(userId, imported);
  expect(await exportAll(userId)).toEqual(before);
  expect(await listTrash(userId, "UTC")).not.toEqual([]);
});

it("leaves out a cover that is no image of the user", async () => {
  const { id } = (await addFile(otherUserId, { name: "a.png", data: PNG }))!;
  const page = {
    id: "a0000000-0000-4000-8000-000000000001",
    parentId: null,
    isFolder: false,
    position: 0,
    title: "Trip",
    icon: null,
    coverId: id,
    isWide: false,
    isLocked: false,
    content: null,
    text: "",
    day: null,
  };
  await importData(userId, { ...nothing, pages: [page] });
  expect((await getPage(userId, page.id))!.coverId).toBeNull();
});

it("leaves a day to the note that it has, unless that is in the trash", async () => {
  const texts = { "pages/Days/2026-12-24.md": "# Imported\n\nSnow" };
  const { id } = await openDayNote(userId, DAY);
  const { data } = await bring(userId, texts);
  expect(data.pages).toMatchObject([{ day: DAY }]);
  expect(await openDayNote(userId, DAY)).toEqual({ id, created: false });
  expect(buildPageTree(await listPages(userId))).toMatchObject([
    { title: "Imported", day: null },
  ]);

  await trashPage(userId, id);
  const again = await bring(userId, texts);
  expect(await openDayNote(userId, DAY)).toEqual({
    id: again.data.pages[0].id,
    created: false,
  });
});

it("only adds as many columns as fit", async () => {
  await createFirstStatus(userId);
  const titles = Array.from({ length: 8 }, (_, index) => `Stage ${index}`);
  const toStatus = (title: string) => ({ title, limit: null });
  const { statusIds } = await importData(userId, {
    ...nothing,
    statuses: ["Doing", ...titles, "Stage 0"].map(toStatus),
  });

  expect(statusIds).toHaveLength(5);
  expect((await listColumns(userId)).map(({ title }) => title)).toEqual([
    "To do",
    "Doing",
    ...titles.slice(0, 5),
    "Done",
  ]);
});

it("takes many tasks, which are listed quickly right after that", async () => {
  // As after an update of the statistics while there was nothing, such as on a new server.
  await getDb().execute(sql`vacuum analyze ${tasksTable}, ${taskDependencies}`);
  const id = (index: number) =>
    `a0000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
  await importData(userId, {
    ...nothing,
    tasks: Array.from({ length: 2500 }, (_, index) => ({
      id: id(index),
      title: `Task ${index}`,
      notes: null,
      files: [],
      steps: [],
      dueDate: null,
      dueTime: null,
      priority: 0,
      repeat: null,
      repeatStart: null,
      list: null,
      status: null,
      projectId: null,
      pageId: null,
      blockId: null,
      waitsFor: index > 0 ? [id(index - 1)] : [],
      createdAt: "2026-12-01T10:00:00.000Z",
      completedAt: null,
    })),
  });

  const tasks = await listAllTasks(userId);
  expect(tasks.map(({ title }) => title)).toEqual(
    Array.from({ length: 2500 }, (_, index) => `Task ${index}`),
  );
  expect(tasks[1].waitsFor).toMatchObject([{ title: "Task 0" }]);
});
