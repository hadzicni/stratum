import { describe, expect, it } from "vitest";

import { createArchive } from "./archive";
import { parseImportFiles, planImport, type NewPage } from "./import";
import type { ImportFile } from "./import-limits";

const files = (texts: Record<string, string>): ImportFile[] =>
  Object.entries(texts).map(([path, text]) => ({ path, text }));

/** Writes the tree as text, such as "Trip(Budget) Books". */
function print(pages: NewPage[], parentId: string | null = null): string {
  return pages
    .filter((page) => page.parentId === parentId)
    .sort((a, b) => a.position - b.position)
    .map(({ id, title }) => {
      const inside = print(pages, id);
      return inside ? `${title}(${inside})` : title;
    })
    .join(" ");
}

const plan = (texts: Record<string, string>) => planImport(files(texts));

describe("planImport", () => {
  it("puts pages inside each other, as their folders are", () => {
    const { pages, failed } = plan({
      "Trip/Budget/Food.md": "# Food",
      "Trip/Budget.md": "# Budget",
      "Trip.md": "# Trip",
      "Books 10.txt": "Text",
      "Books 2.md": "Text",
    });

    expect(print(pages)).toBe("Books 2 Books 10 Trip(Budget(Food))");
    expect(failed).toEqual([]);
    // The database needs the page around another one first.
    pages.forEach(({ parentId }, index) =>
      expect(
        !parentId || pages.slice(0, index).some(({ id }) => id === parentId),
      ).toBe(true),
    );
  });

  it("makes a page of a folder that has none, but not of one around everything", () => {
    expect(
      print(
        plan({
          "notes/work/Plan.md": "",
          "notes/work/ideas/One.md": "",
          "notes/Home.md": "",
        }).pages,
      ),
    ).toBe("Home work(ideas(One) Plan)");
  });

  it("knows the IDs that other apps add to names", () => {
    const id = (digit: string) => digit.repeat(32);
    expect(
      print(
        plan({
          [`Trip ${id("a")}.md`]: "",
          [`Trip/Budget ${id("b")}.md`]: "",
          [`Trip/Budget/Food ${id("c")}.md`]: "",
          [`Old ${id("d")}.md`]: "",
          [`Old ${id("d")}/Inside ${id("e")}.md`]: "",
        }).pages,
      ),
    ).toBe("Old(Inside) Trip(Budget(Food))");
  });

  it("keeps two files with the same name", () => {
    expect(print(plan({ "a.md": "", "a.txt": "" }).pages)).toBe("a a");
  });

  it("links the new pages to each other", () => {
    const { pages } = plan({
      "Café.md": "# Café\n\nSee [the list](Caf%C3%A9/List.md) or [web](x.md).",
      "Café/List.md": "# List\n\n[Back](../Café.md)".normalize("NFD"),
    });
    const [cafe, list] = pages;

    expect(cafe.content?.content?.[0].content).toEqual([
      { type: "text", text: "See " },
      { type: "pageMention", attrs: { id: list.id, title: "the list" } },
      { type: "text", text: " or web." },
    ]);
    expect(list.content?.content?.[0].content).toEqual([
      { type: "pageMention", attrs: { id: cafe.id, title: "Back" } },
    ]);
    expect(list.text).toBe("");
  });

  it("names what cannot be read, and keeps the place of what is inside", () => {
    const { pages, failed } = plan({
      "Deep.md": "> ".repeat(80) + "Text",
      "Deep/Inside.md": "Text",
      "Long.md": "x".repeat(600_000),
    });

    expect(print(pages)).toBe("Deep(Inside)");
    expect(failed).toEqual(["Deep", "Long"]);
  });

  it("reads the pages of an export again", () => {
    const page = { icon: null, content: null, day: null, parentId: null };
    const archive = createArchive({
      pages: [
        { ...page, id: "a", title: "Trip", icon: "🏔️" },
        { ...page, id: "b", title: "Budget: 1/2", parentId: "a" },
      ],
      templates: [{ title: "Week", icon: null, content: { type: "doc" } }],
      tasks: [],
      shownTasks: new Map(),
      lists: [],
      timeZone: "UTC",
    });
    const { pages } = plan({ ...archive, "tasks.md": "# Tasks" });

    expect(print(pages)).toBe("Trip(Budget: 1/2)");
    expect(pages[0].icon).toBe("🏔️");
  });
});

describe("parseImportFiles", () => {
  it("takes paths apart and leaves nothing empty in them", () => {
    expect(parseImportFiles([{ path: "/a/./b.md", text: "" }])).toEqual([
      { path: "a/b.md", text: "" },
    ]);
  });

  it.each([
    [[]],
    ["a.md"],
    [[null]],
    [[{ path: "a.md" }]],
    [[{ path: "a.png", text: "" }]],
    [[{ path: `${"a/".repeat(30)}a.md`, text: "" }]],
    [[{ path: "a.md", text: "x".repeat(5_000_001) }]],
    [Array.from({ length: 501 }, () => ({ path: "a.md", text: "" }))],
  ])("refuses %#", (value) => {
    expect(parseImportFiles(value)).toBeNull();
  });
});
