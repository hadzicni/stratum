import type { JSONContent } from "@tiptap/core";
import type {
  BlockContent,
  ListItem,
  PhrasingContent,
  Root,
  RootContent,
  TableRow,
} from "mdast";
import { gfmToMarkdown } from "mdast-util-gfm";
import { toMarkdown as writeMarkdown } from "mdast-util-to-markdown";

import { getDefaultWidth } from "@/lib/editor/file-blocks";
import { toAlert } from "@/lib/markdown/alerts";
import { toTaskLine } from "@/lib/markdown/task-text";
import type { Step } from "@/lib/tasks/task-input";

/** A task as it is written into a text. */
export type TaskText = {
  title: string;
  notes: string;
  steps: Pick<Step, "title" | "done">[];
  done: boolean;
  /** What else is to be said about it, such as its date. */
  details: string[];
};

export type MarkdownContext = {
  /** The task of a block. Undefined if it was deleted. */
  getTask: (blockId: string) => TaskText | undefined;
  /** What a link to a page leads to. Without an address, it is only its title. */
  getPage: (id: string) => { title: string; url?: string } | undefined;
  /** The current title of a task that a text links to. */
  getTaskTitle: (id: string) => string | undefined;
  /** The address of an image or file. Undefined if it was deleted. */
  getFile: (id: string) => string | undefined;
};

/** Writes a page as Markdown, with its icon and cover above it and its title as the first heading. */
export const pageToMarkdown = (
  page: {
    title: string;
    icon: string | null;
    coverId?: string | null;
    content: JSONContent | null;
  },
  context: MarkdownContext,
): string =>
  toFrontMatter({
    icon: page.icon,
    cover: page.coverId && context.getFile(page.coverId),
  }) +
  write([
    { type: "heading", depth: 1, children: [text(page.title)] },
    ...toBlocks(page.content?.content ?? [], context),
  ]);

/** Writes values that need no quotes above a text, if there are any. */
function toFrontMatter(values: Record<string, string | null | undefined>) {
  const lines = Object.entries(values).flatMap(([name, value]) =>
    value ? `${name}: ${value}\n` : [],
  );
  return lines.length > 0 ? `---\n${lines.join("")}---\n\n` : "";
}

/** Writes groups of tasks as lists below headings. */
export const tasksToMarkdown = (
  title: string,
  groups: { title: string; tasks: TaskText[] }[],
): string =>
  write([
    { type: "heading", depth: 1, children: [text(title)] },
    ...groups.flatMap((group): RootContent[] =>
      group.tasks.length > 0
        ? [
            { type: "heading", depth: 2, children: [text(group.title)] },
            toList(group.tasks.map(toTaskItem)),
          ]
        : [],
    ),
  ]);

const write = (children: RootContent[]): string =>
  writeMarkdown({ type: "root", children } satisfies Root, {
    bullet: "-",
    emphasis: "_",
    rule: "-",
    listItemIndent: "one",
    extensions: [gfmToMarkdown()],
  });

const text = (value: string): PhrasingContent => ({ type: "text", value });
const html = (value: string): RootContent & BlockContent => ({
  type: "html",
  value,
});

const toList = (children: ListItem[], start?: number): BlockContent => ({
  type: "list",
  ordered: start !== undefined,
  start,
  spread: false,
  children,
});

function toTaskItem(task: TaskText) {
  const { notes, steps, done } = task;
  const children: BlockContent[] = [
    {
      type: "paragraph",
      children: [text(toTaskLine(task))],
    },
  ];
  if (notes.trim()) {
    children.push(...toParagraphs(notes));
  }
  if (steps.length > 0) {
    children.push(
      toList(
        steps.map(({ title, done }) => ({
          type: "listItem",
          checked: done,
          children: [{ type: "paragraph", children: [text(title)] }],
        })),
      ),
    );
  }
  return {
    type: "listItem",
    checked: done,
    // Notes are paragraphs of their own.
    spread: notes.trim() !== "",
    children,
  } satisfies ListItem;
}

const toParagraphs = (notes: string): BlockContent[] =>
  notes
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => ({
      type: "paragraph",
      children: paragraph
        .split("\n")
        .flatMap((line, index): PhrasingContent[] =>
          index > 0 ? [{ type: "break" }, text(line)] : [text(line)],
        ),
    }));

type Block = RootContent & BlockContent;

function toBlocks(nodes: JSONContent[], context: MarkdownContext): Block[] {
  const blocks: Block[] = [];
  let tasks: ListItem[] | undefined;
  for (const node of nodes) {
    if (node.type !== "task") {
      tasks = undefined;
      blocks.push(...toBlock(node, context));
      continue;
    }
    const task = node.attrs?.id
      ? context.getTask(node.attrs.id)
      : {
          title: node.attrs?.text,
          notes: "",
          steps: [],
          done: false,
          details: [],
        };
    if (!task?.title.trim()) {
      continue;
    }
    // Tasks below each other are one list.
    if (!tasks) {
      tasks = [];
      blocks.push(toList(tasks) as Block);
    }
    tasks.push(toTaskItem(task));
  }
  return blocks;
}

function toBlock(node: JSONContent, context: MarkdownContext): Block[] {
  const { type, attrs = {}, content = [] } = node;
  const inside = () => toBlocks(content, context);
  const items = (checked?: true): ListItem[] =>
    content.map((item) => ({
      type: "listItem",
      spread: false,
      checked: checked && item.attrs?.checked === true,
      children: toBlocks(item.content ?? [], context),
    }));
  switch (type) {
    case "paragraph": {
      const children = toInline(content, context);
      return children.length > 0 ? [{ type: "paragraph", children }] : [];
    }
    case "heading":
      return [
        {
          type: "heading",
          // The title of the page is the only first heading.
          depth: Math.min(attrs.level + 1, 6) as 2,
          // A line break at the end would make it a paragraph.
          children: toInline(
            content.slice(
              0,
              content.findLastIndex(({ type }) => type !== "hardBreak") + 1,
            ),
            context,
          ),
        },
      ];
    case "bulletList":
      return [toList(items()) as Block];
    case "orderedList":
      return [toList(items(), attrs.start ?? 1) as Block];
    case "taskList":
      return [toList(items(true)) as Block];
    case "blockquote":
      return [{ type: "blockquote", children: inside() }];
    case "callout": {
      // Only a text can be next to the word that makes it a callout.
      const [first] =
        content[0]?.type === "paragraph" ? toBlock(content[0], context) : [];
      const rest = toBlocks(first ? content.slice(1) : content, context);
      const name = toAlert(attrs.icon);
      // Not a text, which would escape the bracket.
      const icon: PhrasingContent = {
        type: "html",
        value: first?.type === "paragraph" ? `[!${name}]\n` : `[!${name}]`,
      };
      return [
        {
          type: "blockquote",
          children:
            first?.type === "paragraph"
              ? [{ ...first, children: [icon, ...first.children] }, ...rest]
              : [{ type: "paragraph", children: [icon] }, ...rest],
        },
      ];
    }
    case "toggle": {
      const [title, ...hidden] = content;
      const name = toHtml(toInline(title?.content ?? [], context));
      const tag =
        title?.type === "heading" ? `h${title.attrs?.level + 1}` : undefined;
      return [
        html(
          `<details${attrs.open ? " open" : ""}>\n<summary>${tag ? `<${tag}>${name}</${tag}>` : name}</summary>`,
        ),
        ...toBlocks(hidden, context),
        html("</details>"),
      ];
    }
    case "codeBlock":
      return [
        {
          type: "code",
          lang: attrs.language,
          value: content.map(({ text = "" }) => text).join(""),
        },
      ];
    case "image": {
      const url = context.getFile(attrs.id);
      if (!url) {
        return attrs.alt
          ? [{ type: "paragraph", children: [text(attrs.alt)] }]
          : [];
      }
      return attrs.width ===
        getDefaultWidth(attrs.naturalWidth, attrs.naturalHeight)
        ? [
            {
              type: "paragraph",
              children: [{ type: "image", url, alt: attrs.alt }],
            },
          ]
        : // Markdown has no width.
          [
            html(
              `<img src="${escapeAttribute(url)}" alt="${escapeAttribute(attrs.alt)}" width="${attrs.width}%">`,
            ),
          ];
    }
    case "file": {
      const url = context.getFile(attrs.id);
      const name = text(attrs.name);
      return [
        {
          type: "paragraph",
          children: [url ? { type: "link", url, children: [name] } : name],
        },
      ];
    }
    case "horizontalRule":
      return [{ type: "thematicBreak" }];
    case "table":
      return [toTable(content, context)];
    default:
      return inside();
  }
}

/** Writes line breaks as HTML, since they would end the row of a table. */
const withoutBreaks = <T extends PhrasingContent>(nodes: T[]) =>
  nodes.map((node): PhrasingContent => {
    if (node.type === "break") {
      return { type: "html", value: "<br>" };
    }
    return "children" in node
      ? ({ ...node, children: withoutBreaks(node.children) } as PhrasingContent)
      : node;
  });

function toTable(rows: JSONContent[], context: MarkdownContext): Block {
  const children = rows.map(({ content = [] }): TableRow => ({
    type: "tableRow",
    children: content.map((cell) => ({
      type: "tableCell",
      children: withoutBreaks(
        (cell.content ?? []).flatMap((line, index): PhrasingContent[] => [
          ...(index > 0 ? [{ type: "break" } as const] : []),
          ...toInline(line.content ?? [], context),
        ]),
      ),
    })),
  }));
  const hasHeader = rows[0]?.content?.every(
    ({ type }) => type === "tableHeader",
  );
  if (!hasHeader) {
    // Markdown has no table without a header.
    const cells = children[0]?.children ?? [];
    children.unshift({
      type: "tableRow",
      children: cells.map(() => ({ type: "tableCell", children: [] })),
    });
  }
  return { type: "table", children };
}

const MARKS = ["link", "bold", "italic", "strike"] as const;

const getMark = (node: JSONContent, type: string) =>
  node.marks?.find((mark) => mark.type === type);

/** Nests the marks of a text, so that what lies next to each other shares them. */
function toInline(
  nodes: JSONContent[],
  context: MarkdownContext,
  [type, ...rest]: readonly string[] = MARKS,
): PhrasingContent[] {
  if (!type) {
    return nodes.flatMap((node) => toLeaf(node, context));
  }
  const result: PhrasingContent[] = [];
  for (let start = 0; start < nodes.length;) {
    const mark = getMark(nodes[start], type);
    let end = start + 1;
    while (end < nodes.length && isSame(getMark(nodes[end], type), mark)) {
      end += 1;
    }
    const children = toInline(nodes.slice(start, end), context, rest);
    result.push(...(mark ? wrap(type, mark.attrs, children) : children));
    start = end;
  }
  return result;
}

type Mark = NonNullable<JSONContent["marks"]>[number];

const isSame = (a: Mark | undefined, b: Mark | undefined) =>
  a?.type === b?.type && a?.attrs?.href === b?.attrs?.href;

function wrap(
  type: string,
  attrs: Mark["attrs"],
  children: PhrasingContent[],
): PhrasingContent[] {
  if (type === "link") {
    return [
      {
        type: "link",
        url: attrs?.href,
        // Links cannot contain links.
        children: children.flatMap((child) =>
          child.type === "link" ? child.children : [child],
        ),
      },
    ];
  }
  // "** bold**" would only show the asterisks, so spaces go outside.
  const inside = [...children];
  const before = takeSpace(inside, "start");
  const after = takeSpace(inside, "end");
  const name = (
    { bold: "strong", italic: "emphasis", strike: "delete" } as const
  )[type as "bold"];
  return [
    ...before,
    ...(inside.length > 0 ? [{ type: name, children: inside }] : []),
    ...after,
  ];
}

/** Takes the spaces off one side, and leaves out a text that has nothing else. */
function takeSpace(
  children: PhrasingContent[],
  side: "start" | "end",
): PhrasingContent[] {
  const child = children.at(side === "start" ? 0 : -1);
  if (child?.type !== "text") {
    return [];
  }
  const value =
    side === "start" ? child.value.trimStart() : child.value.trimEnd();
  if (value === child.value) {
    return [];
  }
  const space =
    side === "start"
      ? child.value.slice(0, child.value.length - value.length)
      : child.value.slice(value.length);
  children.splice(
    side === "start" ? 0 : -1,
    1,
    ...(value ? [text(value)] : []),
  );
  return [text(space)];
}

function toLeaf(
  node: JSONContent,
  { getPage, getTaskTitle }: MarkdownContext,
): PhrasingContent[] {
  const { type, attrs = {} } = node;
  switch (type) {
    case "text":
      return [
        getMark(node, "code")
          ? { type: "inlineCode", value: node.text! }
          : text(node.text!),
      ];
    case "hardBreak":
      return [{ type: "break" }];
    case "pageMention": {
      const { title = attrs.title, url } = getPage(attrs.id) ?? {};
      const name = text(title || "Untitled");
      return [url ? { type: "link", url, children: [name] } : name];
    }
    case "taskMention":
      return [text(getTaskTitle(attrs.id) ?? attrs.title)];
    default:
      return [];
  }
}

const HTML_TAGS = { strong: "strong", emphasis: "em", delete: "del" } as const;

/** Writes a text as HTML, for where Markdown has no effect. */
const toHtml = (nodes: PhrasingContent[]): string =>
  nodes
    .map((node) => {
      switch (node.type) {
        case "text":
          return escapeHtml(node.value);
        case "inlineCode":
          return `<code>${escapeHtml(node.value)}</code>`;
        case "link": {
          return `<a href="${escapeAttribute(node.url)}">${toHtml(node.children)}</a>`;
        }
        case "strong":
        case "emphasis":
        case "delete": {
          const tag = HTML_TAGS[node.type];
          return `<${tag}>${toHtml(node.children)}</${tag}>`;
        }
        default:
          return " ";
      }
    })
    .join("");

const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const escapeAttribute = (value: string) =>
  escapeHtml(value).replaceAll(">", "&gt;").replaceAll('"', "&quot;");
