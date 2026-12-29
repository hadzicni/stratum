import { describe, expect, it } from "vitest";

import { toNotes } from "@/lib/tasks/notes";
import { planImport } from "./import";
import type { Attachment } from "./import-limits";

const task = (values: Record<string, unknown>) => ({
  id: "a0000000-0000-4000-8000-000000000001",
  title: "Pack",
  status: null,
  dueDate: null,
  dueTime: null,
  priority: null,
  repeat: null,
  repeatStart: null,
  list: null,
  project: null,
  notes: null,
  steps: [],
  waitsFor: [],
  page: null,
  block: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  completedAt: null,
  ...values,
});

const id = (digit: number) => `a0000000-0000-4000-8000-00000000000${digit}`;

/** Reads files as an export has them, all of them in one archive. */
function plan(files: Record<string, unknown>) {
  const attachments = new Map(
    Object.entries(files).map(([path, value]): [string, Attachment] => {
      const text = typeof value === "string" ? value : JSON.stringify(value);
      return [
        path,
        { name: path, size: text.length, read: async () => new Blob([text]) },
      ];
    }),
  );
  return planImport(
    Object.entries(files)
      .filter(([path]) => path.endsWith(".md"))
      .map(([path, text]) => ({ path, text: text as string, attachments })),
  );
}

describe("planData", () => {
  it("knows the notes of days by where they are", async () => {
    const { pages } = await plan({
      "pages/Days/2026-12-24.md": "# 24 December 2026\n\nSnow",
      "pages/Days/2026-12-24/Menu.md": "",
      "pages/Days/2026-02-30.md": "",
      "pages/Trip/2026-12-25.md": "",
    });
    const find = (name: string) => pages.find(({ title }) => title === name)!;

    expect(find("24 December 2026")).toMatchObject({
      day: "2026-12-24",
      parentId: null,
    });
    expect(find("Menu").parentId).toBe(find("24 December 2026").id);
    expect(find("2026-02-30")).toMatchObject({ parentId: find("Days").id });
    expect(pages.filter(({ day }) => day)).toHaveLength(1);
  });

  it("leaves no folder when all of its pages are notes of days", async () => {
    const { pages } = await plan({ "pages/Days/2026-12-24.md": "Snow" });
    expect(pages).toMatchObject([{ day: "2026-12-24", parentId: null }]);
  });

  it("reads tasks instead of the text about them", async () => {
    const { pages, tasks, statuses, lists, lost } = await plan({
      "tasks.md": "# Tasks\n\n- [ ] Pack",
      "columns.json": [
        { title: "Backlog" },
        { title: "Doing" },
        { title: "Ready" },
      ],
      "lists.json": [{ name: "Home", icon: "unknown" }],
      "tasks.json": [
        task({
          priority: "high",
          status: "Doing",
          list: "Home",
          waitsFor: [id(2), id(3)],
          steps: [{ title: "Books", done: true }],
        }),
        task({ id: id(2), title: "Order boxes" }),
      ],
    });

    expect(pages).toEqual([]);
    expect(lost).toEqual([{ what: "icon", name: 'unknown, of "Home"' }]);
    expect(statuses).toEqual([{ title: "Doing", limit: null }]);
    expect(lists).toEqual([{ name: "Home", icon: null }]);
    expect(tasks).toMatchObject([
      {
        title: "Pack",
        priority: 3,
        status: "Doing",
        list: "Home",
        // Its other one is not in the export.
        waitsFor: [tasks[1].id],
        steps: [{ title: "Books", done: true }],
      },
      { title: "Order boxes", priority: 0 },
    ]);
    // An export can be imported twice.
    expect(tasks[1].id).not.toBe(id(2));
  });

  it("makes the notes of a project of its page", async () => {
    const { pages, projects, tasks } = await plan({
      "x/pages/Trip.md": "[House](Projects/House.md)",
      "x/pages/Projects/House.md": "# House\n\nBy March",
      "x/pages/Projects/House/Quotes.md": "",
      "x/projects.json": [
        {
          name: "House",
          icon: "home",
          startDate: null,
          endDate: "2027-02-28",
          completedAt: null,
          notes: "pages/Projects/House.md",
        },
        {
          name: "Garden",
          icon: null,
          startDate: "2027-03-01",
          endDate: null,
          completedAt: "2027-04-01T10:00:00.000Z",
          notes: "pages/Projects/Garden.md",
        },
      ],
      "x/tasks.json": [
        task({ project: "pages/Projects/House.md" }),
        task({ id: id(2), project: "pages/Projects/Garden.md" }),
      ],
    });

    expect(
      pages.map(({ title, parentId, icon }) => [
        title,
        pages.find(({ id }) => id === parentId)?.title,
        icon,
      ]),
    ).toEqual([
      ["House", undefined, "home"],
      ["Quotes", "House", null],
      ["Trip", undefined, null],
      ["Garden", undefined, null],
    ]);
    expect(projects).toMatchObject([
      { pageId: pages[0].id, endDate: "2027-02-28" },
      { pageId: pages[3].id, completedAt: "2027-04-01T10:00:00.000Z" },
    ]);
    expect(tasks.map(({ projectId }) => projectId)).toEqual(
      projects.map(({ id }) => id),
    );
  });

  it("finds the tasks of a page again, but leaves its to-dos", async () => {
    const { pages, tasks } = await plan({
      "pages/Trip.md": [
        "# Trip",
        "",
        "- [ ] Book (2026-12-24 14:30, high priority, every week, Travel)",
        "",
        "  By train",
        "",
        "  - [x] Seats",
        "",
        "- [ ] Not a task",
        "- [ ] Also none",
        '- [ ] Pack\\_it (waits for "Book")',
        "- [x] Pack\\_it",
        "",
        "> - [ ] Same",
        "> - [ ] Same",
        "> - [ ] Same",
      ].join("\n"),
      "tasks.json": [
        // Done before, and in the same block.
        task({
          title: "Book",
          dueDate: "2026-12-17",
          repeat: "weekly",
          repeatStart: "2026-12-17",
          completedAt: "2026-12-17T10:00:00.000Z",
          page: "pages/Trip.md",
          block: id(9),
        }),
        task({
          id: id(2),
          title: "Book",
          notes: toNotes("By train"),
          steps: [{ title: "Seats", done: true }],
          dueDate: "2026-12-24",
          dueTime: "14:30",
          priority: "high",
          repeat: "weekly",
          repeatStart: "2026-12-17",
          list: "Travel",
          page: "pages/Trip.md",
          block: id(9),
        }),
        task({
          id: id(3),
          title: "Pack_it",
          waitsFor: [id(2)],
          page: "pages/Trip.md",
          block: id(8),
        }),
        task({ id: id(4), title: "Same", page: "pages/Trip.md", block: id(7) }),
        task({ id: id(5), title: "Same", page: "pages/Trip.md", block: id(6) }),
        // Someone took it out of the text.
        task({ id: id(6), title: "Gone", page: "pages/Trip.md", block: id(5) }),
      ],
    });

    const [before, book, pack, same, twin, gone] = tasks;
    const block = ({ blockId, title }: typeof book) => ({
      type: "task",
      attrs: { id: blockId, text: title },
    });
    const todo = (text: string, checked = false) => ({
      type: "taskItem",
      attrs: { checked },
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    });
    expect(pages[0].content?.content).toEqual([
      block(book),
      {
        type: "taskList",
        content: [todo("Not a task"), todo("Also none")],
      },
      block(pack),
      { type: "taskList", content: [todo("Pack_it", true)] },
      {
        type: "blockquote",
        content: [
          block(same),
          block(twin),
          { type: "taskList", content: [todo("Same")] },
        ],
      },
    ]);
    expect(before.blockId).toBe(book.blockId);
    expect(tasks.slice(0, 5).map(({ pageId }) => pageId)).toEqual(
      Array(5).fill(pages[0].id),
    );
    expect(gone).toMatchObject({ pageId: null, blockId: null });
  });

  it("says what could not be read, and takes the rest", async () => {
    const { pages, tasks, lost } = await plan({
      "pages/Trip.md": "",
      "lists.json": "[",
      "projects.json": {},
      "tasks.json": [
        null,
        task({ title: "" }),
        task({ waitsFor: [id(2)] }),
        task({ id: id(2), title: "Order", waitsFor: [id(1)] }),
      ],
    });

    expect(pages).toHaveLength(1);
    expect(tasks.map(({ title, waitsFor }) => [title, waitsFor])).toEqual([
      ["Pack", []],
      ["Order", []],
    ]);
    expect(lost).toEqual([
      { what: "data", name: "lists.json" },
      { what: "data", name: "projects.json" },
      { what: "task" },
      { what: "task" },
      { what: "order" },
    ]);
  });

  it("only reads the data of an export", async () => {
    const { pages, tasks } = await plan({
      "Notes.md": "",
      "tasks.md": "",
      "tasks.json": [task({})],
    });

    expect(pages.map(({ title }) => title)).toEqual(["Notes", "tasks"]);
    expect(tasks).toEqual([]);
  });
});
