import { describe, expect, it } from "vitest";

import type { Dependencies } from "@/db/dependencies";
import type { Task } from "@/db/schema";
import { getColumns } from "@/lib/board";

import { createArchive, type ExportedPage } from "./archive";

const page = (
  id: string,
  title: string,
  values: Partial<ExportedPage> = {},
): ExportedPage => ({
  id,
  title,
  parentId: null,
  isFolder: false,
  icon: null,
  content: null,
  day: null,
  projectId: null,
  ...values,
});

const task = (values: Partial<Task & Dependencies>) =>
  ({
    id: "t",
    title: "Task",
    notes: "",
    steps: [],
    listId: null,
    projectId: null,
    pageId: null,
    blockId: null,
    dueDate: null,
    priority: 0,
    repeat: null,
    statusId: null,
    completedAt: null,
    createdAt: new Date("2026-12-23T23:30:00Z"),
    waitsFor: [],
    ...values,
  }) as Task & Dependencies;

const mention = (id: string) => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "pageMention", attrs: { id, title: "Old title" } }],
    },
  ],
});

const empty = {
  pages: [],
  tasks: [],
  shownTasks: new Map(),
  lists: [],
  projects: [],
  columns: getColumns([{ id: "w", title: "Waiting" }]),
  templates: [],
  birthDate: null,
  timeZone: "Europe/Zurich",
};

describe("createArchive", () => {
  it("has the pages in folders, also those with the same title", () => {
    const files = createArchive({
      ...empty,
      pages: [
        page("a", "Trip", { icon: "luggage" }),
        page("b", "Trip"),
        page("a1", "Budget", { parentId: "a", content: mention("b") }),
        page("n", "24 December 2026", { day: "2026-12-24" }),
        page("u", ""),
      ],
    });

    expect(files).toEqual({
      "pages/Trip.md": "---\nicon: luggage\n---\n\n# Trip\n",
      "pages/Trip 2.md": "# Trip\n",
      "pages/Trip/Budget.md": "# Budget\n\n[Trip](../Trip%202.md)\n",
      "pages/Days/2026-12-24.md": "# 24 December 2026\n",
      "pages/Untitled.md": "# Untitled\n",
    });
  });

  it("has folders without a file of their own", () => {
    const files = createArchive({
      ...empty,
      pages: [
        page("f", "Work", { isFolder: true }),
        page("e", "Empty", { isFolder: true, parentId: "f" }),
        page("a", "Work", { content: mention("f") }),
        page("b", "Plan", { parentId: "f" }),
      ],
    });

    expect(files).toEqual({
      "pages/Work/": "",
      "pages/Work/Empty/": "",
      "pages/Work/Plan.md": "# Plan\n",
      "pages/Work 2.md": "# Work\n\n[Work](Work/)\n",
    });
  });

  it("has the projects, with their notes in a folder", () => {
    const files = createArchive({
      ...empty,
      pages: [
        page("p", "Move house", { projectId: "m", content: mention("a") }),
        page("i", "Quotes", { parentId: "p" }),
        page("a", "Projects"),
      ],
      projects: [
        {
          id: "m",
          name: "Move house",
          icon: "home",
          startDate: null,
          endDate: "2027-02-28",
          completedAt: new Date("2026-12-24T23:30:00Z"),
          pageId: "p",
        },
      ],
      tasks: [
        task({ title: "Pack", projectId: "m", pageId: "p" }),
        task({ title: "Paint", projectId: "m", pageId: "a" }),
      ],
    });

    expect(files["pages/Projects/Move house.md"]).toBe(
      "# Move house\n\n[Projects](../Projects%202.md)\n",
    );
    expect(files["pages/Projects/Move house/Quotes.md"]).toBe("# Quotes\n");
    expect(JSON.parse(files["projects.json"])).toEqual([
      {
        name: "Move house",
        icon: "home",
        startDate: null,
        endDate: "2027-02-28",
        completedOn: "2026-12-25",
        notes: "pages/Projects/Move house.md",
      },
    ]);
    expect(files["tasks.md"]).toContain("- [ ] Pack (Move house)\n");
    expect(files["tasks.md"]).toContain(
      '- [ ] Paint (Move house, in "Projects")\n',
    );
    expect(JSON.parse(files["tasks.json"])[0]).toMatchObject({
      project: "Move house",
      page: "pages/Projects/Move house.md",
    });
  });

  it("says what a task waits for", () => {
    const waitsFor = [
      { id: "b", title: "Order boxes", done: false },
      { id: "c", title: "Sign", done: true },
    ];
    const files = createArchive({
      ...empty,
      tasks: [
        task({ title: "Pack", waitsFor }),
        task({ title: "Rest", waitsFor, completedAt: new Date() }),
      ],
    });

    expect(files["tasks.md"]).toContain(
      '- [ ] Pack (waits for "Order boxes")\n',
    );
    expect(files["tasks.md"]).toContain("- [x] Rest\n");
    expect(JSON.parse(files["tasks.json"])[0].waitsFor).toEqual([
      "Order boxes",
      "Sign",
    ]);
  });

  it("only has the title of a page that is not in it", () => {
    const files = createArchive({
      ...empty,
      pages: [page("a", "A", { content: mention("trashed") })],
      templates: [{ title: "Week", icon: null, content: mention("a") }],
    });

    expect(files["pages/A.md"]).toBe("# A\n\nOld title\n");
    expect(files["templates/Week.md"]).toBe("# Week\n\n[A](../pages/A.md)\n");
  });

  it("has the date of birth, if there is one", () => {
    const files = createArchive({ ...empty, birthDate: "1990-05-17" });

    expect(Object.keys(files)).toEqual(["profile.json"]);
    expect(JSON.parse(files["profile.json"])).toEqual({
      dateOfBirth: "1990-05-17",
    });
    expect(createArchive(empty)).toEqual({});
  });

  it("has all tasks as text and as data", () => {
    const files = createArchive({
      ...empty,
      pages: [page("a", "Trip")],
      lists: [{ id: "l", name: "Home", icon: "home" }],
      tasks: [
        task({
          title: "Water the plants",
          dueDate: "2026-12-24",
          dueTime: "14:30",
          priority: 3,
          repeat: "weekly",
          listId: "l",
          pageId: "a",
          steps: [{ id: "s", title: "Balcony", done: true }],
        }),
        task({ title: "Answer", statusId: "w" }),
        task({ title: "Rest", completedAt: new Date("2026-12-24T10:00:00Z") }),
      ],
    });

    expect(JSON.parse(files["lists.json"])).toEqual([
      { name: "Home", icon: "home" },
    ]);
    expect(files["tasks.md"]).toBe(
      [
        "# Tasks",
        "",
        "## To do",
        "",
        '- [ ] Water the plants (2026-12-24 14:30, high priority, every week, Home, in "Trip")',
        "  - [x] Balcony",
        "",
        "## Waiting",
        "",
        "- [ ] Answer",
        "",
        "## Done",
        "",
        "- [x] Rest",
        "",
      ].join("\n"),
    );
    expect(JSON.parse(files["tasks.json"])[0]).toEqual({
      title: "Water the plants",
      status: "To do",
      dueDate: "2026-12-24",
      dueTime: "14:30",
      priority: "high",
      repeat: "weekly",
      list: "Home",
      project: null,
      notes: "",
      steps: [{ title: "Balcony", done: true }],
      waitsFor: [],
      page: "pages/Trip.md",
      createdOn: "2026-12-24",
      completedOn: null,
    });
    expect(
      JSON.parse(files["tasks.json"]).map(
        ({ status }: { status: string }) => status,
      ),
    ).toEqual(["To do", "Waiting", "Done"]);
  });
});
