import { describe, expect, it } from "vitest";

import { createArchive } from "./archive";
import { planImport, type PlannedPage } from "./import";
import type { ImportFile } from "./import-limits";

const files = (texts: Record<string, string>): ImportFile[] =>
  Object.entries(texts).map(([path, text]) => ({ path, text }));

/** Writes the tree as text, such as "Trip(Budget) Books". A folder ends with "/". */
function print(pages: PlannedPage[], parentId: string | null = null): string {
  return pages
    .filter((page) => page.parentId === parentId)
    .map(({ id, isFolder, title }) => {
      const inside = print(pages, id);
      const name = isFolder ? `${title}/` : title;
      return inside ? `${name}(${inside})` : name;
    })
    .join(" ");
}

const plan = (texts: Record<string, string>) => planImport(files(texts));

describe("planImport", () => {
  it("puts pages inside each other, as their folders are", async () => {
    const { pages, failed } = await plan({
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

  it("keeps a folder that has no page, but not one around everything", async () => {
    expect(
      print(
        (
          await plan({
            "notes/work/Plan.md": "",
            "notes/work/ideas/One.md": "",
            "notes/Home.md": "",
          })
        ).pages,
      ),
    ).toBe("Home work/(ideas/(One) Plan)");
  });

  it("knows the IDs that other apps add to names", async () => {
    const id = (digit: string) => digit.repeat(32);
    expect(
      print(
        (
          await plan({
            [`Trip ${id("a")}.md`]: "",
            [`Trip/Budget ${id("b")}.md`]: "",
            [`Trip/Budget/Food ${id("c")}.md`]: "",
            [`Old ${id("d")}.md`]: "",
            [`Old ${id("d")}/Inside ${id("e")}.md`]: "",
          })
        ).pages,
      ),
    ).toBe("Old(Inside) Trip(Budget(Food))");
  });

  it("keeps two files with the same name", async () => {
    expect(print((await plan({ "a.md": "", "a.txt": "" })).pages)).toBe("a a");
  });

  it("keeps files from different archives with the same path", async () => {
    const { pages } = await planImport(
      ["One", "Two", "Three"].map((title) => ({
        path: "/./README.md",
        text: `# ${title}`,
      })),
    );
    expect(print(pages)).toBe("One Two Three");
  });

  it("does not take long for a lot of spaces or open brackets", async () => {
    const start = performance.now();
    const { failed } = await plan({
      "Spaces.md": `a${" ".repeat(200_000)}b`,
      "Html.md": `<details><summary>${"<a".repeat(100_000)}</summary>\n\nx\n\n</details>`,
    });
    expect(failed).toEqual([]);
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it("links the new pages to each other", async () => {
    const { pages } = await plan({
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
  });

  it("names what cannot be read, and keeps the place of what is inside", async () => {
    const { pages, failed } = await plan({
      "Deep.md": "> ".repeat(80) + "Text",
      "Deep/Inside.md": "Text",
      "Long.md": "x".repeat(600_000),
    });

    expect(print(pages)).toBe("Deep(Inside)");
    expect(failed).toEqual(["Deep", "Long"]);
  });

  it("reads the pages of an export again", async () => {
    const page = {
      isFolder: false,
      icon: null,
      content: null,
      day: null,
      projectId: null,
      parentId: null,
    };
    const archive = createArchive({
      pages: [
        { ...page, id: "a", title: "Trip", icon: "luggage" },
        { ...page, id: "b", title: "Budget: 1/2", parentId: "a" },
      ],
      templates: [{ title: "Week", icon: null, content: { type: "doc" } }],
      projects: [],
      tasks: [],
      shownTasks: new Map(),
      lists: [],
      columns: [],
      birthDate: null,
      timeZone: "UTC",
    });
    const { pages } = await plan({ ...archive, "tasks.md": "# Tasks" });

    expect(print(pages)).toBe("Trip(Budget: 1/2)");
    expect(pages[0].icon).toBe("luggage");
  });

  it("reads the only folder of an export again, and links to it", async () => {
    const { pages } = await plan({
      "pages/Work/Plan.md": "[All](../Work/)",
      "pages/Work/Ideas/One.md": "",
    });

    expect(print(pages)).toBe("Work/(Ideas/(One) Plan)");
    expect(
      pages.find(({ title }) => title === "Plan")?.content?.content?.[0]
        .content,
    ).toEqual([
      { type: "pageMention", attrs: { id: pages[0].id, title: "All" } },
    ]);
  });

  it("leaves out a folder with nothing that can be read", async () => {
    const { pages, failed } = await plan({
      "Work/Long.md": "x".repeat(600_000),
      "Home.md": "",
    });

    expect(print(pages)).toBe("Home");
    expect(failed).toEqual(["Long"]);
  });
});
