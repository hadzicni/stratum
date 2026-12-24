import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { parsePageContent } from "@/lib/editor/content";
import { BUILT_IN_TEMPLATES } from "@/lib/templates";

import { pageFromMarkdown } from "./from-markdown";
import {
  pageToMarkdown,
  tasksToMarkdown,
  type MarkdownContext,
} from "./to-markdown";

const nothing: MarkdownContext = {
  getTask: () => undefined,
  getPage: () => undefined,
  getTaskTitle: () => undefined,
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
  node(type, lines, { colspan: 1, rowspan: 1, colwidth: null });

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
      node("table", [
        node("tableRow", [
          cell("tableHeader", p("Name")),
          cell("tableHeader", p("Price")),
        ]),
        node("tableRow", [
          cell("tableCell", p("a | b")),
          cell("tableCell", p("One", node("hardBreak"), "two")),
        ]),
      ]),
    ],
    "table without a header": [
      node("table", [
        node("tableRow", [
          cell("tableCell", p("1")),
          cell("tableCell", p("2")),
        ]),
      ]),
    ],
  };

  it.each(Object.entries(blocks))("keeps %s", (_, content) => {
    expect(read(write(doc(...content)))).toEqual(content);
  });

  it("keeps the title and the icon", () => {
    const page = { title: "Trip to *Norway*", icon: "luggage", content: null };
    const markdown = pageToMarkdown(page, nothing);

    expect(markdown).toBe(
      "---\nicon: luggage\n---\n\n# Trip to \\*Norway\\*\n",
    );
    expect(pageFromMarkdown(markdown, "file")).toEqual(page);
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
        notes: "About the tent.",
        steps: [{ title: "Find her number", done: true }],
        done: false,
        details: ["2026-12-24"],
      },
      b: { title: "Pack", notes: "", steps: [], done: true, details: [] },
    };

    expect(
      write(doc(task("a"), task("gone"), task("b"), task(null, "New")), {
        getTask: (id) => tasks[id],
      }),
    ).toBe(
      [
        "- [ ] Call Anna (2026-12-24)",
        "",
        "  About the tent.",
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
    const task = { notes: "", steps: [], done: false, details: [] };
    expect(
      tasksToMarkdown("Tasks", [
        { title: "To do", tasks: [{ ...task, title: "One" }] },
        { title: "Doing", tasks: [] },
      ]),
    ).toBe("# Tasks\n\n## To do\n\n- [ ] One\n");
  });
});

describe("pageFromMarkdown", () => {
  it("takes the name of the file if there is no title", () => {
    expect(pageFromMarkdown("## Packing\n\nBoots", "Trip")).toEqual({
      title: "Trip",
      icon: null,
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
    ).toEqual({ title: "Real", icon: null, content: null });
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
          "Note[^1] [bad](javascript:alert(1)) <u>under</u>",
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
