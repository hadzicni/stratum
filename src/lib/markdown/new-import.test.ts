import { describe, expect, it } from "vitest";

import { hasCircle, parseImportedIds, parseNewImport } from "./new-import";

const id = (digit: number) => `a0000000-0000-4000-8000-00000000000${digit}`;

const block = { type: "task", attrs: { id: id(8), text: "Pack" } };
const page = {
  id: id(1),
  parentId: null,
  isFolder: false,
  title: "Move house",
  icon: null,
  coverId: null,
  isWide: false,
  isLocked: false,
  content: { type: "doc", content: [block] },
};
const project = {
  id: id(2),
  pageId: id(1),
  startDate: null,
  endDate: "2027-02-28",
  completedAt: null,
};
const task = {
  id: id(3),
  title: "Pack",
  notes: null,
  steps: [{ id: id(9), title: "Books", done: true }],
  files: [],
  dueDate: "2026-12-24",
  dueTime: "14:30",
  priority: 3,
  repeat: "weekly",
  repeatStart: "2026-12-10",
  list: "Home",
  status: "Doing",
  projectId: id(2),
  pageId: id(1),
  blockId: id(8),
  waitsFor: [],
  createdAt: "2026-12-01T10:00:00.000Z",
  completedAt: null,
};
const all = {
  pages: [page],
  projects: [project],
  lists: [{ name: "Home", icon: "home" }],
  statuses: [{ title: "Doing", limit: 3 }],
  tasks: [task],
};
const nothing = {
  pages: [],
  projects: [],
  lists: [],
  statuses: [],
  tasks: [],
};
const other = {
  ...task,
  id: id(4),
  projectId: null,
  pageId: null,
  blockId: null,
};

describe("parseNewImport", () => {
  it("takes what belongs together", async () => {
    expect(await parseNewImport(all)).toMatchObject(all);
    expect(await parseNewImport(nothing)).toEqual(nothing);
    expect(
      await parseNewImport({
        ...nothing,
        tasks: [
          { ...other, waitsFor: [id(5)] },
          { ...other, id: id(5) },
        ],
      }),
    ).not.toBeNull();
  });

  it.each([
    ["nothing", null],
    ["no list of tasks", { ...all, tasks: undefined }],
    ["an invalid page", { ...all, pages: [{ ...page, icon: "x" }] }],
    ["a project without its page", { ...all, pages: [] }],
    ["two projects with one page", { ...all, projects: [project, project] }],
    ["a project without a name", { ...all, pages: [{ ...page, title: "" }] }],
    [
      "a project in a folder",
      {
        ...all,
        pages: [{ ...page, isFolder: true, content: null }],
        tasks: [],
      },
    ],
    [
      "a project that ends before it starts",
      { ...all, projects: [{ ...project, startDate: "2027-03-01" }] },
    ],
    ["an unknown icon", { ...all, lists: [{ name: "Home", icon: "x" }] }],
    ["a list without a name", { ...all, lists: [{ name: " ", icon: null }] }],
    ["a long status", { ...all, statuses: [{ title: "x".repeat(31) }] }],
    ["a limit of zero", { ...all, statuses: [{ title: "Doing", limit: 0 }] }],
    ["too many tasks", { ...all, tasks: Array(20_001).fill(task) }],
    ["the same task twice", { ...all, tasks: [other, other] }],
  ])("refuses %s", async (_, value) => {
    expect(await parseNewImport(value)).toBeNull();
  });

  it.each([
    ["an invalid ID", { id: "3" }],
    ["no title", { title: "" }],
    ["a day that does not exist", { dueDate: "2026-02-30" }],
    ["a repetition without a start", { repeatStart: null }],
    ["a start without a repetition", { repeat: null }],
    ["an unknown priority", { priority: 4 }],
    ["no steps", { steps: undefined }],
    ["no files", { files: undefined }],
    ["no time of creation", { createdAt: null }],
    ["a time from long ago", { createdAt: "0000-01-01T00:00:00Z" }],
    ["an invalid time", { completedAt: "yesterday" }],
    ["a project that is not there", { projectId: id(7) }],
    ["a page that is not there", { pageId: id(7) }],
    ["a block that is not in the page", { blockId: id(7) }],
    ["a page without a block", { blockId: null }],
    ["a block without a page", { pageId: null }],
    ["a project other than that of its page", { projectId: null }],
    ["a task to wait for that is not there", { waitsFor: [id(7)] }],
    ["a task that waits for itself", { waitsFor: [id(3)] }],
  ])("refuses a task with %s", async (_, values) => {
    expect(
      await parseNewImport({ ...all, tasks: [{ ...task, ...values }] }),
    ).toBeNull();
  });
});

describe("hasCircle", () => {
  const wait = (name: string, ...waitsFor: string[]) => ({
    id: name,
    waitsFor,
  });

  it("finds tasks that wait for each other", () => {
    expect(hasCircle([wait("a", "b"), wait("b", "c"), wait("c", "a")])).toBe(
      true,
    );
    expect(
      hasCircle([
        wait("a", "b", "c", "b"),
        wait("b", "d"),
        wait("c", "d"),
        wait("d"),
      ]),
    ).toBe(false);
  });
});

describe("parseImportedIds", () => {
  const ids = {
    pageIds: [id(1)],
    projectIds: [],
    taskIds: [id(2)],
    listIds: [],
    statusIds: [],
  };

  it("only takes IDs", () => {
    expect(parseImportedIds({ ...ids, more: 1 })).toEqual(ids);
    expect(parseImportedIds({ ...ids, taskIds: ["1"] })).toBeNull();
    expect(parseImportedIds({ ...ids, listIds: undefined })).toBeNull();
    expect(parseImportedIds(null)).toBeNull();
  });
});
