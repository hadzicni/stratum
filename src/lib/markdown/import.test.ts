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
    const { pages, lost } = await plan({
      "Trip/Budget/Food.md": "# Food",
      "Trip/Budget.md": "# Budget",
      "Trip.md": "# Trip",
      "Books 10.txt": "Text",
      "Books 2.md": "Text",
    });

    expect(print(pages)).toBe("Books 2 Books 10 Trip(Budget(Food))");
    expect(lost).toEqual([]);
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
    const { lost } = await plan({
      "Spaces.md": `a${" ".repeat(200_000)}b`,
      "Html.md": `<details><summary>${"<a".repeat(100_000)}</summary>\n\nx\n\n</details>`,
    });
    expect(lost).toEqual([]);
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
    const { pages, lost } = await plan({
      "Deep.md": "> ".repeat(80) + "Text",
      "Deep/Inside.md": "Text",
      "Long.md": "x".repeat(600_000),
    });

    expect(print(pages)).toBe("Deep(Inside)");
    expect(lost).toEqual([
      { what: "page", name: "Deep" },
      { what: "page", name: "Long" },
    ]);
  });

  it("reads the pages of an export again", async () => {
    const page = {
      isFolder: false,
      icon: null,
      coverId: null,
      isWide: false,
      isLocked: false,
      content: null,
      day: null,
      projectId: null,
      parentId: null,
    };
    const { texts } = createArchive({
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
      files: [],
      birthDate: null,
    });
    const { pages } = await plan({ ...texts, "tasks.md": "# Tasks" });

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

  it("finds the images and files of the pages", async () => {
    const attachment = (name: string, size = 5) => ({
      name,
      size,
      read: async () => new Blob(["Hello"]),
    });
    const attachments = new Map([
      ["export/files/a.jpg", attachment("a.jpg")],
      ["export/files/b 2.pdf", attachment("b 2.pdf", 50_000_000)],
      ["export/files/unused.pdf", attachment("unused.pdf")],
    ]);
    const { pages, files: found } = await planImport(
      files({
        "export/pages/Trip/Plan.md":
          '<img src="../../files/a.jpg" alt="A fjord" width="25%">\n\n[b.pdf](../../files/b%202.pdf)',
        "export/pages/Trip.md":
          "[The plan](Trip/Plan.md) [our image](../files/a.jpg)\n\n[c](../files/c.jpg)",
        "export/pages/Long.md": `![](../files/a.jpg) ${"x".repeat(1_100_000)}`,
      }).map((file) => ({ ...file, attachments })),
    );

    expect(
      found.map(({ attachment, name, alt, isImage, width }) => ({
        path: attachment.name,
        name,
        alt,
        isImage,
        width,
      })),
    ).toEqual([
      {
        path: "a.jpg",
        name: "a.jpg",
        alt: "",
        isImage: false,
        width: undefined,
      },
      {
        path: "a.jpg",
        name: "a.jpg",
        alt: "A fjord",
        isImage: true,
        width: 25,
      },
      // As it was called before the export.
      {
        path: "b 2.pdf",
        name: "b.pdf",
        alt: "",
        isImage: false,
        width: undefined,
      },
    ]);
    const plan = pages.find(({ title }) => title === "Plan")!;
    expect(plan.content?.content).toEqual([
      { type: "file", attrs: { id: found[1].id, name: "a.jpg", size: 5 } },
      {
        type: "file",
        attrs: { id: found[2].id, name: "b.pdf", size: 10_000_000 },
      },
    ]);
  });

  it("leaves out a folder with nothing that can be read", async () => {
    const { pages, lost } = await plan({
      "Work/Long.md": "x".repeat(600_000),
      "Home.md": "",
    });

    expect(print(pages)).toBe("Home");
    expect(lost).toEqual([{ what: "page", name: "Long" }]);
  });

  it("says what it leaves out", async () => {
    const attachments = new Map(
      ["photo.jpg", "table.csv", "Trip.md", "more.zip"].map((name) => [
        name,
        { name, size: 1, read: async () => new Blob(["x"]) },
      ]),
    );
    const text = [
      "---",
      "tags: [a]",
      "icon: 🏔",
      "aliases:",
      "  - Norway",
      "cover: gone.jpg",
      "---",
      "# Trip",
      "",
      "![A fjord](photo.jpg) and [a page](My%20page.md), [web](https://a.ch)",
      "",
      "![Gone](gone.png) [Below](#below)",
      "",
      '<iframe src="https://a.ch"></iframe>',
    ].join("\n");
    const { pages, lost } = await planImport([
      { path: "Trip.md", text, attachments },
    ]);

    expect(pages).toMatchObject([{ title: "Trip", icon: null }]);
    expect(lost).toEqual([
      { what: "icon", name: '🏔, in "Trip"' },
      { what: "values", name: 'tags, aliases, in "Trip"' },
      { what: "file", name: 'gone.jpg, in "Trip"' },
      { what: "link", name: 'My page.md, in "Trip"' },
      { what: "file", name: 'gone.png, in "Trip"' },
      { what: "heading", name: '#below, in "Trip"' },
      { what: "embedded", name: 'iframe, in "Trip"' },
      { what: "unused", name: "table.csv" },
    ]);
  });

  it("says that it leaves out some of an export", async () => {
    const names = ["pages/Trip.md", "templates/Week.md", "profile.json"];
    const attachments = new Map(
      names.map((name) => [
        name,
        { name, size: 1, read: async () => new Blob(["{}"]) },
      ]),
    );
    const { pages, lost } = await planImport(
      names.slice(0, 2).map((path) => ({ path, text: "", attachments })),
    );
    expect(print(pages)).toBe("Trip");
    expect(lost).toEqual([
      { what: "template", name: "Week" },
      { what: "profile" },
    ]);
  });
});
