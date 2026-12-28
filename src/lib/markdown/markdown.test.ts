import type { JSONContent } from "@tiptap/core";
import { parseNotes, toNotes, type Notes } from "@/lib/tasks/notes";
import { describe, expect, it } from "vitest";

import { parsePageContent } from "@/lib/editor/content";
import { BUILT_IN_TEMPLATES } from "@/lib/pages/templates";

import { pageFromMarkdown, type FileUse } from "./from-markdown";
import {
  pageToMarkdown,
  tasksToMarkdown,
  type MarkdownContext,
} from "./to-markdown";

const nothing: MarkdownContext = {
  getTask: () => undefined,
  getPage: () => undefined,
  getTaskTitle: () => undefined,
  getFile: () => undefined,
};

const PAGE_ID = "b0000000-0000-4000-8000-000000000001";

type Mark = string | { type: string; attrs: object };
const t = (text: string, ...marks: Mark[]): JSONContent => ({
  type: "text",
  text,
  ...(marks.length > 0 && {
    marks: marks.map((mark) =>
      typeof mark === "string" ? { type: mark } : mark,
    ),
  }),
});
const node = (
  type: string,
  content: JSONContent[] = [],
  attrs?: object,
): JSONContent => ({
  type,
  ...(attrs && { attrs }),
  ...(content.length > 0 && { content }),
});
const p = (...content: (string | JSONContent)[]) =>
  node(
    "paragraph",
    content.map((item) => (typeof item === "string" ? t(item) : item)),
  );
const doc = (...content: JSONContent[]) => node("doc", content);
const cell = (type: "tableHeader" | "tableCell", ...lines: JSONContent[]) =>
  node(type, lines, { colspan: 1, rowspan: 1, colwidth: null, align: null });
const table = (widths: number[] | null, ...rows: JSONContent[][]) =>
  node(
    "table",
    rows.map((cells) => node("tableRow", cells)),
    { widths },
  );
const align = (alignment: string, { attrs, ...cell }: JSONContent) => ({
  ...cell,
  attrs: { ...attrs, align: alignment },
});

const write = (content: JSONContent, context: Partial<MarkdownContext> = {}) =>
  pageToMarkdown(
    { title: "Page", icon: null, content },
    { ...nothing, ...context },
  ).replace(/^# Page\n\n?/, "");

/** Reads a text below a title, and fails if the server would not store it. */
function read(markdown: string, ...context: [object?]): JSONContent[] {
  const { content } = pageFromMarkdown(`# Page\n\n${markdown}`, "", ...context);
  if (!content) {
    return [];
  }
  const result = parsePageContent(JSON.stringify(content));
  if ("error" in result) {
    throw new Error(result.error);
  }
  // Reading adds nothing that the editor would leave out.
  expect(result.content).toEqual(content);
  return content.content!;
}

describe("a page as Markdown and back", () => {
  const link = { type: "link", attrs: { href: "https://example.com/a?b=c" } };
  const blocks: Record<string, JSONContent[]> = {
    text: [
      p(
        "Plain, ",
        t("bold", "bold"),
        ", ",
        t("bold and ", "bold"),
        t("italic", "bold", "italic"),
        ", ",
        t("gone", "strike"),
        " and ",
        t("code", "code"),
        " with a ",
        t("link", link),
        ".",
      ),
    ],
    "text that looks like Markdown": [
      p(
        "1. *not* a list, # no heading, [no](link) and <b>no tag</b> &amp; _so on_",
      ),
      p("- no list"),
      p("[ ] nothing to do"),
      p("| no | table |"),
    ],
    "lines of a paragraph": [p("First", node("hardBreak"), "second")],
    headings: [1, 2, 3].map((level) =>
      node("heading", [t(`Level ${level}`)], { level }),
    ),
    lists: [
      node("bulletList", [
        node("listItem", [
          p("Outside"),
          node("bulletList", [node("listItem", [p("Inside")])]),
        ]),
        node("listItem", [p("Next")]),
      ]),
      node(
        "orderedList",
        [node("listItem", [p("Three")]), node("listItem", [p("Four")])],
        { start: 3, type: null },
      ),
    ],
    "lists next to each other": [
      node("bulletList", [node("listItem", [p("One")])]),
      node("bulletList", [node("listItem", [p("Two")])]),
    ],
    checklist: [
      node("taskList", [
        node(
          "taskItem",
          [
            p("Done"),
            node("taskList", [
              node("taskItem", [p("Open")], { checked: false }),
            ]),
          ],
          { checked: true },
        ),
      ]),
    ],
    quote: [node("blockquote", [p("Someone said it."), p("Twice.")])],
    callout: [
      node("callout", [p("Bring ", t("boots", "bold"), ".")], {
        icon: "hiking",
      }),
      node("callout", [node("bulletList", [node("listItem", [p("A list")])])], {
        icon: "warning",
      }),
    ],
    toggle: [
      node(
        "toggle",
        [
          p(
            "Who & what <else>? ",
            t("Here", {
              type: "link",
              attrs: { href: 'https://example.com/?a="b"&c' },
            }),
            " or ",
            t("there", "bold", "italic"),
            " with ",
            t("<code>", "code"),
          ),
          p("Hidden"),
          node("toggle", [p("Inside"), p("Deeper")], { open: true }),
        ],
        { open: false },
      ),
      node("toggle", [node("heading", [t("Large")], { level: 2 }), p("Text")], {
        open: true,
      }),
      p("After it"),
    ],
    code: [
      node("codeBlock", [t("const a = `b`;\n\n```\n  indented")], {
        language: "typescript",
      }),
      node("codeBlock", [], { language: null }),
    ],
    divider: [p("Above"), node("horizontalRule"), p("Below")],
    table: [
      table(
        null,
        [cell("tableHeader", p("Name")), cell("tableHeader", p("Price"))],
        [
          cell("tableCell", p("a | b")),
          cell("tableCell", p("One", node("hardBreak"), "two")),
        ],
      ),
    ],
    "table without a header": [
      table(null, [cell("tableCell", p("1")), cell("tableCell", p("2"))]),
    ],
    "table with widths and text that is not on the left": [
      p("Above"),
      table(
        [120, 300, 64],
        [
          cell("tableHeader", p("Name")),
          align("center", cell("tableHeader", p("Size"))),
          align("right", cell("tableHeader", p("Price"))),
        ],
        [
          cell("tableCell", p("a")),
          align("center", cell("tableCell", p("b"))),
          align("right", cell("tableCell", p("c"))),
        ],
      ),
    ],
    columns: [
      p("Above"),
      node("columns", [
        node("column", [
          node("heading", [t("Left")], { level: 2 }),
          node("bulletList", [node("listItem", [p("One")])]),
        ]),
        node("column", [p()]),
        node("column", [p("Right")]),
      ]),
      p("Between"),
      node("columns", [node("column", [p("a")]), node("column", [p("b")])]),
    ],
    contents: [node("contents"), p("Below")],
    "links as cards": [
      node("linkCard", [], {
        href: "https://example.com/a_b?c=1&d=(2)",
        title: 'A *new* "page"',
        description: 'What "it" is about',
      }),
      node("linkCard", [], {
        href: "https://example.com/",
        title: null,
        description: "",
      }),
      p("Below"),
    ],
    "what Markdown has no signs for": [
      p(
        "Go",
        t("ne o", "underline"),
        "ver ",
        t("with ", "highlight"),
        t("a marker", "bold", "highlight"),
        t(" and", "underline", "highlight"),
        t("a link", link, "highlight"),
      ),
      node(
        "toggle",
        [p(t("Title", "highlight"), " and ", t("more", "underline"))],
        {
          open: true,
        },
      ),
    ],
  };

  it.each(Object.entries(blocks))("keeps %s", (_, content) => {
    expect(read(write(doc(...content)))).toEqual(content);
  });

  it("keeps the title and the icon", () => {
    const page = {
      title: "Trip to *Norway*",
      icon: "luggage",
      coverId: null,
      isWide: false,
      isLocked: false,
      content: null,
    };
    const markdown = pageToMarkdown(page, nothing);

    expect(markdown).toBe(
      "---\nicon: luggage\n---\n\n# Trip to \\*Norway\\*\n",
    );
    expect(pageFromMarkdown(markdown, "file")).toEqual(page);
  });

  it("keeps how it is shown", () => {
    const page = {
      title: "Trip",
      icon: null,
      coverId: null,
      isWide: true,
      isLocked: true,
      content: null,
    };
    const markdown = pageToMarkdown(page, nothing);
    expect(markdown).toBe("---\nwide: true\nlocked: true\n---\n\n# Trip\n");
    expect(pageFromMarkdown(markdown, "file")).toEqual(page);
  });

  it("keeps the cover, unless it is not there", () => {
    const page = {
      title: "Trip",
      icon: null,
      coverId: "a",
      isWide: false,
      isLocked: false,
      content: null,
    };
    const url = "../files/A%20fjord.jpg";
    const markdown = pageToMarkdown(page, { ...nothing, getFile: () => url });

    expect(markdown).toBe(`---\ncover: ${url}\n---\n\n# Trip\n`);
    expect(
      pageFromMarkdown(markdown, "file", {
        getFile: (found) =>
          found === url ? { type: "file", attrs: { id: "a" } } : undefined,
      }),
    ).toEqual(page);
    expect(pageFromMarkdown(markdown, "file").coverId).toBeNull();
    expect(pageToMarkdown(page, nothing)).toBe("# Trip\n");
  });

  it("writes a callout as an alert, which other apps know", () => {
    const callout = (icon: string) =>
      write(doc(node("callout", [p("Slippery")], { icon })));
    expect(callout("warning")).toBe("> [!WARNING]\n> Slippery\n");
    expect(callout("hiking")).toBe("> [!hiking]\n> Slippery\n");
  });

  it("keeps a link to a page", () => {
    const content = [
      p("See ", node("pageMention", [], { id: PAGE_ID, title: "Budget" }), "."),
    ];
    const markdown = write(doc(...content), {
      getPage: () => ({ title: "Budget", url: "Trip/Budget.md" }),
    });

    expect(markdown).toBe("See [Budget](Trip/Budget.md).\n");
    expect(
      read(markdown, {
        getPageId: (url: string) =>
          url === "Trip/Budget.md" ? PAGE_ID : undefined,
      }),
    ).toEqual(content);
    // Without the other page, only the text of the link is left.
    expect(read(markdown)).toEqual([p("See Budget.")]);
  });

  describe("with images and files", () => {
    const attached = "files/a (1).jpg";
    /** Says what the text says about the file, as an import would. */
    const getFile = (url: string, use: FileUse) =>
      url.startsWith("files/")
        ? node("file", [], {
            id: PAGE_ID,
            name: [decodeURIComponent(url), use.isImage, use.text, use.width]
              .filter((value) => value !== undefined)
              .join(" "),
            size: 1,
          })
        : undefined;
    const file = (name: string) =>
      node("file", [], { id: PAGE_ID, name, size: 1 });
    const readFiles = (markdown: string) => read(markdown, { getFile });
    const image = (attrs: object) =>
      node("image", [], {
        id: PAGE_ID,
        alt: "",
        caption: "",
        width: 100,
        naturalWidth: 4,
        naturalHeight: 3,
        ...attrs,
      });
    const writeFiles = (...content: JSONContent[]) =>
      write(doc(...content), { getFile: () => encodeURI(attached) });

    it("writes the width of an image only if it is not as usual", () => {
      expect(writeFiles(image({ alt: "A *fjord*" }))).toBe(
        "![A \\*fjord\\*](files/a%20\\(1\\).jpg)\n",
      );
      expect(writeFiles(image({ alt: '"<b>"', width: 25 }))).toBe(
        '<img src="files/a%20(1).jpg" alt="&quot;&lt;b&gt;&quot;" width="25%">\n',
      );
      const upright = { naturalHeight: 9 };
      expect(writeFiles(image({ ...upright, width: 50 }))).toMatch(/^!\[]/);
      expect(writeFiles(image(upright))).toContain('width="100%"');
    });

    it("keeps the caption of an image", () => {
      for (const width of [100, 25]) {
        const markdown = writeFiles(
          image({ alt: "Fjord", caption: 'The "big" one', width }),
        );
        let caption: string | undefined;
        read(markdown, {
          getFile(_: string, use: FileUse) {
            caption = use.caption;
            return file("x");
          },
        });
        expect(caption).toBe('The "big" one');
      }
    });

    it("reads again what it writes, wherever it is", () => {
      const inside = [
        image({ alt: '"A" > B' }),
        image({ alt: "C", width: 25 }),
      ];
      const link = file("x.pdf");
      const read = [
        file(`${attached} true "A" > B`),
        file(`${attached} true C 25`),
      ];
      const readLink = file(`${attached} false x.pdf`);
      for (const [content, expected] of [
        [
          [...inside, link, link],
          [...read, readLink, readLink],
        ],
        [
          [node("callout", [link, ...inside], { icon: "warning" })],
          [node("callout", [readLink, ...read], { icon: "warning" })],
        ],
        [
          [node("callout", [p("Text"), ...inside], { icon: "warning" })],
          [node("callout", [p("Text"), ...read], { icon: "warning" })],
        ],
        [
          [node("toggle", [p("Title"), ...inside, link], { open: true })],
          [node("toggle", [p("Title"), ...read, readLink], { open: true })],
        ],
        [
          [node("bulletList", [node("listItem", [p("One"), link, ...inside])])],
          [
            node("bulletList", [
              node("listItem", [p("One"), readLink, ...read]),
            ]),
          ],
        ],
      ]) {
        expect(readFiles(writeFiles(...content))).toEqual(expected);
      }
    });

    it("puts an image between the text around it, and a file below it", () => {
      expect(
        readFiles(
          "First  \n![One](files/1.png)\nthen [the **plan**](files/p.pdf) and\n![Two][two]\n\n[two]: files/2.png",
        ),
      ).toEqual([
        p("First"),
        file("files/1.png true One"),
        p("then the ", t("plan", "bold"), " and"),
        file("files/p.pdf false the plan"),
        file("files/2.png true Two"),
      ]);
    });

    it("keeps those of headings, tables and titles of toggles", () => {
      expect(
        readFiles("## Plan ![](files/1.png)\n\n| ![](files/2.png) |\n| - |"),
      ).toEqual([
        node("heading", [t("Plan ")], { level: 1 }),
        file("files/1.png true "),
        table(null, [cell("tableHeader", p())]),
        file("files/2.png true "),
      ]);
      expect(
        readFiles(
          '<details>\n<summary><a href="files/a.txt">A</a></summary>\n\nB\n\n</details>',
        ),
      ).toEqual([
        node("toggle", [p("A"), file("files/a.txt false A"), p("B")], {
          open: false,
        }),
      ]);
    });

    it("reads images from HTML, but not from a comment", () => {
      expect(
        readFiles(
          '<p align="center">\n<img width="75%" src=\'files/1.png\' alt="A &amp; B">\nBelow\n</p>\n\n<!-- <img src="files/2.png"> -->\n\nSee <img src="files/3.png" width="300"> there',
        ),
      ).toEqual([
        file("files/1.png true A & B 75"),
        p("Below"),
        p("See"),
        file("files/3.png true "),
        p("there"),
      ]);
    });

    it("leaves the images of other sites there", () => {
      const link = {
        type: "link",
        attrs: { href: "https://example.com/a.png" },
      };
      expect(
        readFiles(
          'See ![A](https://example.com/a.png)\n\n<img src="https://example.com/a.png">',
        ),
      ).toEqual([p("See ", t("A", link)), p(t("Image", link))]);
    });

    it("keeps the words of what was deleted", () => {
      expect(
        write(doc(image({ alt: "A fjord" }), image({}), file("x.pdf"))),
      ).toBe("A fjord\n\nx.pdf\n");
    });
  });

  it("reads what the templates write", () => {
    for (const { content } of BUILT_IN_TEMPLATES) {
      expect(() => read(write(content))).not.toThrow();
    }
  });
});

describe("pageToMarkdown", () => {
  it("keeps a heading that ends with a line break", () => {
    const end = node("hardBreak");
    expect(
      write(doc(node("heading", [t("Title"), end, end], { level: 1 }))),
    ).toBe("## Title\n");
  });

  it("keeps line breaks in the bold text of a table", () => {
    const line = p(
      t("a", "bold"),
      { ...node("hardBreak"), marks: [{ type: "bold" }] },
      t("b", "bold"),
    );
    const cell = node("tableHeader", [line]);
    expect(write(doc(node("table", [node("tableRow", [cell])])))).toContain(
      "**a<br>b**",
    );
  });

  it("puts spaces outside of bold text", () => {
    expect(write(doc(p("a", t(" bold ", "bold"), "b")))).toBe("a **bold** b\n");
  });

  it("writes tasks below each other as one list", () => {
    const task = (id: string | null, text = "") =>
      node("task", [], { id, text });
    const tasks: Record<string, ReturnType<MarkdownContext["getTask"]>> = {
      a: {
        title: "Call Anna",
        notes: toNotes("About the tent."),
        files: [{ id: "f", name: "map.pdf" }],
        steps: [{ title: "Find her number", done: true }],
        done: false,
        details: ["2026-12-24"],
      },
      b: {
        title: "Pack",
        notes: null,
        files: [],
        steps: [],
        done: true,
        details: [],
      },
    };

    expect(
      write(doc(task("a"), task("gone"), task("b"), task(null, "New")), {
        getTask: (id) => tasks[id],
        getFile: () => "files/map.pdf",
      }),
    ).toBe(
      [
        "- [ ] Call Anna (2026-12-24)",
        "",
        "  About the tent.",
        "",
        "  [map.pdf](files/map.pdf)",
        "",
        "  - [x] Find her number",
        "- [x] Pack",
        "- [ ] New",
        "",
      ].join("\n"),
    );
  });
});

describe("tasksToMarkdown", () => {
  it("leaves out groups without tasks", () => {
    const task = {
      notes: null,
      files: [],
      steps: [],
      done: false,
      details: [],
    };
    expect(
      tasksToMarkdown(
        "Tasks",
        [
          { title: "To do", tasks: [{ ...task, title: "One" }] },
          { title: "Doing", tasks: [] },
        ],
        nothing,
      ),
    ).toBe("# Tasks\n\n## To do\n\n- [ ] One\n");
  });

  it("writes notes with their formats, and files by their name", () => {
    const line = (text: string, ...marks: object[]) => ({
      type: "paragraph",
      content: [{ type: "text", text, marks }],
    });
    const notes = parseNotes({
      type: "doc",
      content: [
        line("First", { type: "bold" }),
        line("second"),
        { type: "paragraph" },
        line("third"),
        {
          type: "bulletList",
          content: [{ type: "listItem", content: [line("Boots")] }],
        },
      ],
    }) as Notes;
    const task = {
      title: "Pack",
      notes,
      files: [{ id: "gone", name: "a.pdf" }],
      steps: [],
      done: false,
      details: [],
    };
    expect(
      tasksToMarkdown("Tasks", [{ title: "To do", tasks: [task] }], nothing),
    ).toBe(
      [
        "# Tasks",
        "",
        "## To do",
        "",
        "- [ ] Pack",
        "",
        "  **First**\\",
        "  second",
        "",
        "  third",
        "",
        "  - Boots",
        "",
        "  a.pdf",
        "",
      ].join("\n"),
    );
  });
});

describe("pageFromMarkdown", () => {
  it("takes the name of the file if there is no title", () => {
    expect(pageFromMarkdown("## Packing\n\nBoots", "Trip")).toEqual({
      title: "Trip",
      icon: null,
      coverId: null,
      isWide: false,
      isLocked: false,
      content: doc(node("heading", [t("Packing")], { level: 2 }), p("Boots")),
    });
    expect(pageFromMarkdown("", "Empty").content).toBeNull();
  });

  it("knows only the icons that are here", () => {
    const getIcon = (value: string) =>
      pageFromMarkdown(`---\nicon: ${value}\n---\n# Trip\n`, "file").icon;
    expect(getIcon("sailing-boat")).toBe("sailing-boat");
    expect(getIcon("LiPlane")).toBeNull();
    expect(getIcon("🧳")).toBeNull();
    expect(pageFromMarkdown("# Trip\n\nicon: luggage", "file").icon).toBeNull();
  });

  it("leaves out the values of other apps at the start", () => {
    expect(
      pageFromMarkdown("---\ntags: [a]\ntitle: x\n---\n# Real\n", "file"),
    ).toEqual({
      title: "Real",
      icon: null,
      coverId: null,
      isWide: false,
      isLocked: false,
      content: null,
    });
    expect(pageFromMarkdown("---\n\nText", "file").content?.content).toEqual([
      node("horizontalRule"),
      p("Text"),
    ]);
  });

  it("turns alerts into callouts", () => {
    expect(read("> [!WARNING]\n> Slippery")).toEqual([
      node("callout", [p("Slippery")], { icon: "warning" }),
    ]);
    expect(read("> [!abstract]\n> Of another app")).toEqual([
      node("callout", [p("Of another app")], { icon: "idea" }),
    ]);
  });

  it("keeps the text of what does not exist here", () => {
    expect(
      read(
        [
          "###### Deep",
          "",
          "![A boat](https://example.com/boat.png) and ![](boat.png)",
          "",
          "<div>A <b>box</b><!-- hidden --></div>",
          "",
          "Note[^1] [bad](javascript:alert(1)) <small>under</small>",
          "",
          "[^1]: The note",
        ].join("\n"),
      ),
    ).toEqual([
      node("heading", [t("Deep")], { level: 3 }),
      p(
        t("A boat", {
          type: "link",
          attrs: { href: "https://example.com/boat.png" },
        }),
        " and Image",
      ),
      p("A box"),
      p("Note[1] bad under"),
      p("[1] The note"),
    ]);
  });

  it("reads formats that are HTML, also when they are not closed", () => {
    expect(
      read("a <u>b **c** <MARK class='x'>d</u> e</mark> f\n\n<u>g\n\nh"),
    ).toEqual([
      p(
        "a ",
        t("b ", "underline"),
        t("c", "bold", "underline"),
        t(" ", "underline"),
        t("d", "underline", "highlight"),
        t(" e", "highlight"),
        " f",
      ),
      p(t("g", "underline")),
      p("h"),
    ]);
  });

  it("starts each item with a line of text", () => {
    expect(read("- > Quote")).toEqual([
      node("bulletList", [
        node("listItem", [p(), node("blockquote", [p("Quote")])]),
      ]),
    ]);
  });

  it("has marks in the order of the editor, and none on code", () => {
    expect(read("~~**[a](https://example.com)**~~ and **`b`**")).toEqual(
      read("[**~~a~~**](https://example.com) and `b`"),
    );
  });

  it("keeps the address of a link on code", () => {
    expect(read("[`code`](https://example.com)")).toEqual([
      p(t("code", { type: "link", attrs: { href: "https://example.com" } })),
    ]);
  });

  it("keeps the text next to the tags of a toggle", () => {
    const title = "<details>\n<summary>Title</summary>";
    const toggle = (...hidden: JSONContent[]) =>
      node("toggle", [p("Title"), ...hidden], { open: false });

    expect(read(`${title}\n\nInside\n\n</details>\nAfter`)).toEqual([
      toggle(p("Inside")),
      p("After"),
    ]);
    expect(read(`${title}\n\nIn\n\n<p>side</p>\n</details>`)).toEqual([
      toggle(p("In"), p("side")),
    ]);
    expect(read(`${title}In</details>\n${title}side</details> after`)).toEqual([
      toggle(p("In")),
      toggle(p("side")),
      p("after"),
    ]);
    expect(
      read(`${title}\n<details><summary>B</summary>b</details>a\n</details>`),
    ).toEqual([
      toggle(node("toggle", [p("B"), p("b")], { open: false }), p("a")),
    ]);
  });

  it("reads the format of a title in HTML", () => {
    const summary =
      'A  <b>bold</b>\n<span>x</span>y <a class="a" href="https://a.b/?c&amp;d">link</a> <code>&lt;i></code> ';
    expect(read(`<details><summary>${summary}</summary></details>`)).toEqual([
      node(
        "toggle",
        [
          p(
            "A ",
            t("bold", "bold"),
            " x y ",
            t("link", { type: "link", attrs: { href: "https://a.b/?c&d" } }),
            " ",
            t("<i>", "code"),
          ),
        ],
        { open: false },
      ),
    ]);
  });

  it("does not lose the text after a toggle that never ends", () => {
    expect(read("<details>\n<summary>Title</summary>\n\nText")).toEqual([
      node("toggle", [p("Title"), p("Text")], { open: false }),
    ]);
  });
});
