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

import { getDefaultWidth } from "@/lib/editor/blocks/file-attributes";
import type { StoredFile } from "@/lib/files/files";
import { toAlert } from "@/lib/markdown/alerts";
import {
  text,
  toInline,
  toHtml,
  escapeAttribute,
} from "@/lib/markdown/inline-to-markdown";
import { toTaskLine } from "@/lib/markdown/task-text";
import type { Notes } from "@/lib/tasks/notes";
import type { Step } from "@/lib/tasks/task-input";

/** A task as it is written into a text. */
export type TaskText = {
  title: string;
  notes: Notes | null;
  /** The names of its files, and where they are if they are there. */
  files: Pick<StoredFile, "id" | "name">[];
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

/** Writes a page as Markdown, with its icon and the like above it and its title as the first heading. */
export const pageToMarkdown = (
  page: {
    title: string;
    icon: string | null;
    coverId?: string | null;
    isWide?: boolean;
    isLocked?: boolean;
    content: JSONContent | null;
  },
  context: MarkdownContext,
): string =>
  toFrontMatter({
    icon: page.icon,
    cover: page.coverId && context.getFile(page.coverId),
    wide: page.isWide,
    locked: page.isLocked,
  }) +
  write([
    { type: "heading", depth: 1, children: [text(page.title)] },
    ...toBlocks(page.content?.content ?? [], context),
  ]);

/** Writes values that need no quotes above a text, if there are any. */
function toFrontMatter(
  values: Record<string, string | boolean | null | undefined>,
) {
  const lines = Object.entries(values).flatMap(([name, value]) =>
    value ? `${name}: ${value}\n` : [],
  );
  return lines.length > 0 ? `---\n${lines.join("")}---\n\n` : "";
}

/** Stands for the headings of a page, which Markdown cannot list by itself. */
export const CONTENTS = "<!-- contents -->";

/** Is above a link that is shown as a card. */
export const LINK_CARD = "<!-- card -->";

/** Are around columns and between them, which are below each other in Markdown. */
export const COLUMNS = {
  start: "<!-- columns -->",
  next: "<!-- next column -->",
  end: "<!-- end of columns -->",
};

/** Writes groups of tasks as lists below headings. */
export const tasksToMarkdown = (
  title: string,
  groups: { title: string; tasks: TaskText[] }[],
  context: MarkdownContext,
): string =>
  write([
    { type: "heading", depth: 1, children: [text(title)] },
    ...groups.flatMap((group): RootContent[] =>
      group.tasks.length > 0
        ? [
            { type: "heading", depth: 2, children: [text(group.title)] },
            toList(group.tasks.map((task) => toTaskItem(task, context))),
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

function toTaskItem(task: TaskText, context: MarkdownContext) {
  const { notes, files, steps, done } = task;
  const children: BlockContent[] = [
    {
      type: "paragraph",
      children: [text(toTaskLine(task))],
    },
  ];
  if (notes) {
    children.push(...toBlocks(joinLines(notes), context));
  }
  if (files.length > 0) {
    children.push({
      type: "paragraph",
      children: files.flatMap(({ id, name }, index): PhrasingContent[] => {
        const url = context.getFile(id);
        const label = text(name);
        return [
          ...(index > 0 ? [{ type: "break" } as const] : []),
          url ? { type: "link", url, children: [label] } : label,
        ];
      }),
    });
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
    // Notes and files are paragraphs of their own.
    spread: notes !== null || files.length > 0,
    children,
  } satisfies ListItem;
}

/** Makes one paragraph of the lines without an empty one in between. */
function joinLines(notes: Notes): JSONContent[] {
  const blocks: JSONContent[] = [];
  let current: JSONContent[] | undefined;
  for (const block of notes.content) {
    if (block.type !== "paragraph" || !block.content) {
      current = undefined;
      if (block.type !== "paragraph") {
        blocks.push(block);
      }
    } else if (current) {
      current.push({ type: "hardBreak" }, ...block.content);
    } else {
      current = [...block.content];
      blocks.push({ type: "paragraph", content: current });
    }
  }
  return blocks;
}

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
          notes: null,
          files: [],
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
    tasks.push(toTaskItem(task, context));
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
      const { alt, caption } = attrs;
      if (!url) {
        const words = caption || alt;
        return words ? [{ type: "paragraph", children: [text(words)] }] : [];
      }
      return attrs.width ===
        getDefaultWidth(attrs.naturalWidth, attrs.naturalHeight)
        ? [
            {
              type: "paragraph",
              children: [{ type: "image", url, alt, title: caption || null }],
            },
          ]
        : // Markdown has no width.
          [
            html(
              `<img src="${escapeAttribute(url)}" alt="${escapeAttribute(alt)}"${caption ? ` title="${escapeAttribute(caption)}"` : ""} width="${attrs.width}%">`,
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
    case "linkCard": {
      const { href, title, description } = attrs;
      return [
        html(LINK_CARD),
        {
          type: "paragraph",
          children: [
            {
              type: "link",
              url: href,
              title: description || null,
              children: [text(title || href)],
            },
          ],
        },
      ];
    }
    case "columns":
      return [
        html(COLUMNS.start),
        ...content.flatMap((column, index) => [
          ...(index > 0 ? [html(COLUMNS.next)] : []),
          ...toBlocks(column.content ?? [], context),
        ]),
        html(COLUMNS.end),
      ];
    case "contents":
      return [html(CONTENTS)];
    case "horizontalRule":
      return [{ type: "thematicBreak" }];
    case "table":
      return [
        // Markdown has no widths for columns.
        ...(attrs.widths
          ? [html(`<!-- widths: ${attrs.widths.join(" ")} -->`)]
          : []),
        toTable(content, context),
      ];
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
  return {
    type: "table",
    align: rows[0]?.content?.map(({ attrs }) => attrs?.align ?? null),
    children,
  };
}
