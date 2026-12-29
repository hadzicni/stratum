import type { JSONContent } from "@tiptap/core";
import type {
  Definition,
  Html,
  ListItem,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from "mdast";
import { fromMarkdown as readMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

import { toAlt } from "@/lib/editor/blocks/file-attributes";
import { isWebLink } from "@/lib/editor/blocks/link-card";
import { MAX_COLUMNS } from "@/lib/editor/columns";
import { HEADING_LEVELS } from "@/lib/editor/extensions";
import { ALIGNMENTS, toColumnWidth } from "@/lib/editor/table";
import { fromAlert } from "@/lib/markdown/alerts";
import {
  parseHtml,
  withoutComments,
  stripHtml,
  IMAGE_TAG,
  readImageTag,
} from "@/lib/markdown/html";
import {
  truncate,
  getPlainText,
  tidySpaces,
  trimBreaks,
  toInline,
} from "@/lib/markdown/inline-from-markdown";
import type { Lost } from "@/lib/markdown/lost";
import { COLUMNS, CONTENTS, LINK_CARD } from "@/lib/markdown/to-markdown";
import { findPageIcon } from "@/lib/pages/page-icons";
import { normalizeTitle } from "@/lib/pages/page-input";

export type ImportedPage = {
  title: string;
  icon: string | null;
  /** The ID of the file that is its cover, if that is imported as well. */
  coverId: string | null;
  isWide: boolean;
  isLocked: boolean;
  /** Null if there is nothing below the title. */
  content: JSONContent | null;
};

/** How a text shows a file. */
export type FileUse = {
  /** The description of an image, or what the link to a file says. */
  text: string;
  /** What is below an image. */
  caption?: string;
  isImage: boolean;
  /** Undefined if the text says nothing about it. */
  width?: number;
};

type Context = {
  /** The ID of the page that a relative link leads to, if it is imported as well. */
  getPageId?: (url: string) => string | undefined;
  /** The block of the file that a relative link leads to, if it is imported as well. */
  getFile?: (url: string, use: FileUse) => JSONContent | undefined;
  /** Is told what the page will not have, and which one of its kind it was. */
  onLost?: (what: Lost["what"], detail?: string) => void;
};

export type State = Context & {
  definitions: ReadonlyMap<string, Definition>;
  /** What to take off the level of each heading. */
  above: number;
  /** Takes the images and files that are in a text, which can only be below it. */
  files: JSONContent[];
};

/** Reads a page from Markdown. Its title is the first heading, or the given name. */
export function pageFromMarkdown(
  source: string,
  name: string,
  context: Context = {},
): ImportedPage {
  const { icon, cover, isWide, isLocked, others, text } =
    splitFrontMatter(source);
  const pageIcon = findPageIcon(icon)?.id ?? null;
  if (icon && !pageIcon) {
    // Other apps have icons of their own.
    context.onLost?.("icon", icon);
  }
  if (others.length > 0) {
    context.onLost?.("values", others.join(", "));
  }
  const { children } = readMarkdown(text, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  }) satisfies Root;
  const [first] = children;
  const hasTitle = first?.type === "heading" && first.depth === 1;
  const fullTitle = normalizeTitle(hasTitle ? getPlainText(first) : name);
  const title = truncate(fullTitle);
  if (title !== fullTitle) {
    context.onLost?.("title");
  }
  const coverId =
    cover && context.getFile?.(cover, { text: "", isImage: true })?.attrs?.id;
  if (cover && !coverId) {
    context.onLost?.("file", cover);
  }
  const content = toPage(hasTitle ? children.slice(1) : children, {
    ...context,
    definitions: new Map(
      children.flatMap((node) =>
        node.type === "definition" ? [[node.identifier, node]] : [],
      ),
    ),
    above: hasTitle ? 1 : 0,
    files: [],
  });
  return {
    title,
    icon: pageIcon,
    coverId: coverId || null,
    isWide,
    isLocked,
    content: content.length > 0 ? { type: "doc", content } : null,
  };
}

const OWN_VALUES = new Set(["icon", "cover", "wide", "locked"]);

/** Takes off the values between two lines of dashes at the start, and finds what an export has there. */
function splitFrontMatter(source: string): {
  icon?: string;
  cover?: string;
  isWide: boolean;
  isLocked: boolean;
  /** The names of what only other apps know. */
  others: string[];
  text: string;
} {
  const text = source.replace(/^\uFEFF/, "");
  const [values = ""] =
    /^---[ \t]*\r?\n(?:[^\n]*\n)*?---[ \t]*(?:\r?\n|$)/.exec(text) ?? [];
  const names = [...values.matchAll(/^([^\s:#-][^:\r\n]*):(?=\s)/gm)].map(
    ([, name]) => name,
  );
  const icon = /^icon:[ \t]*["']?([^"'\r\n]+?)["']?[ \t]*\r?$/m.exec(
    values,
  )?.[1];
  const cover = /^cover:[ \t]*(\S+)[ \t]*\r?$/m.exec(values)?.[1];
  return {
    cover,
    isWide: /^wide:[ \t]*true[ \t]*\r?$/m.test(values),
    isLocked: /^locked:[ \t]*true[ \t]*\r?$/m.test(values),
    icon,
    others: names.filter((name) => !OWN_VALUES.has(name)),
    text: text.slice(values.length),
  };
}

const paragraph = (content: JSONContent[] = []): JSONContent =>
  content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };

const DETAILS =
  /^\s*<details(\s[^>]*)?>\s*(?:<summary[^>]*>([^]*?)<\/summary>)?/i;

const isHtml = (value: string) => (node: RootContent) =>
  node.type === "html" && node.value === value;

/** Makes a card of a line that only has a link. */
function toLinkCard(node: RootContent, state: State): JSONContent | null {
  const link = node.type === "paragraph" ? node.children[0] : undefined;
  if (link?.type !== "link" || !isWebLink(link.url)) {
    return null;
  }
  const title = toAlt(
    toInline(link.children, state)
      .map(({ text = "" }) => text)
      .join(""),
  );
  return {
    type: "linkCard",
    attrs: {
      href: link.url,
      // Without one, the site is asked for it again.
      title: title === link.url ? null : title,
      description: toAlt(link.title ?? ""),
    },
  };
}

/** Makes the blocks of a page, where columns can be next to each other. */
function toPage(nodes: RootContent[], state: State): JSONContent[] {
  const start = nodes.findIndex(isHtml(COLUMNS.start));
  const end = nodes.findIndex(
    (node, index) => index > start && isHtml(COLUMNS.end)(node),
  );
  if (start < 0 || end < 0) {
    return toBlocks(nodes, state);
  }
  const columns: RootContent[][] = [[]];
  for (const node of nodes.slice(start + 1, end)) {
    if (isHtml(COLUMNS.next)(node)) {
      columns.push([]);
    } else {
      columns.at(-1)!.push(node);
    }
  }
  const inside = columns.slice(0, MAX_COLUMNS).map((nodes) => {
    const content = toBlocks(nodes, state);
    return {
      type: "column",
      content: content.length > 0 ? content : [paragraph()],
    };
  });
  // More than there can be are below them.
  const rest = columns.slice(MAX_COLUMNS).flat();
  return [
    ...toBlocks(nodes.slice(0, start), state),
    { type: "columns", content: inside },
    ...toBlocks(rest, state),
    ...toPage(nodes.slice(end + 1), state),
  ];
}

/** What an export says about the columns of the table below it. */
const WIDTHS = /^<!-- widths:((?: \d{1,4}){1,100}) -->$/;

const EMBEDDED = /<(iframe|video|audio|embed|object|svg)\b/gi;

const html = (value: string): Html => ({ type: "html", value });

function toBlocks(source: RootContent[], state: State): JSONContent[] {
  const nodes = [...source];
  const blocks: JSONContent[] = [];
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    const details = node.type === "html" ? DETAILS.exec(node.value) : null;
    const widths = node.type === "html" && WIDTHS.exec(node.value)?.[1];
    const next = nodes[index + 1];
    if (widths && next?.type === "table") {
      const [table, ...files] = toBlock(next, state);
      blocks.push(
        {
          ...table,
          attrs: {
            widths: widths.trim().split(/\s+/).map(Number).map(toColumnWidth),
          },
        },
        ...files,
      );
      index += 1;
      continue;
    }
    const card = isHtml(LINK_CARD)(node) && next && toLinkCard(next, state);
    if (card) {
      blocks.push(card);
      index += 1;
      continue;
    }
    if (!details) {
      blocks.push(...toBlock(node, state));
      continue;
    }
    const end = findDetailsEnd(nodes, index);
    const last = nodes[end.index] as Html | undefined;
    const [start, attributes = "", summary = ""] = details;
    const { value } = node as { value: string };
    const files: JSONContent[] = [];
    blocks.push({
      type: "toggle",
      attrs: { open: /\bopen\b/i.test(attributes) },
      content: [
        toSummary(summary, { ...state, files }),
        ...files,
        // A piece of HTML also has the text right next to the tags.
        ...toBlocks(
          end.index === index
            ? [html(value.slice(start.length, end.from))]
            : [
                html(value.slice(start.length)),
                ...nodes.slice(index + 1, end.index),
                ...(last ? [html(last.value.slice(0, end.from))] : []),
              ],
          state,
        ),
      ],
    });
    index = end.index;
    if (last) {
      // Goes on after the toggle.
      nodes[index] = html(last.value.slice(end.to));
      index -= 1;
    }
  }
  return blocks;
}

/** The place of the "</details>" that belongs to the "<details>" at an index. */
function findDetailsEnd(
  nodes: RootContent[],
  index: number,
): { index: number; from: number; to: number } {
  let depth = 0;
  for (let at = index; at < nodes.length; at += 1) {
    const node = nodes[at];
    if (node.type === "html") {
      for (const match of node.value.matchAll(/<details\b|<\/details>/gi)) {
        const [tag] = match;
        depth += tag.startsWith("</") ? -1 : 1;
        if (depth <= 0) {
          return { index: at, from: match.index, to: match.index + tag.length };
        }
      }
    }
  }
  return { index: nodes.length, from: 0, to: 0 };
}

function toSummary(summary: string, state: State): JSONContent {
  const level = /^\s*<h([1-6])/i.exec(summary)?.[1];
  const content = tidySpaces(toInline(parseHtml(summary), state));
  return level
    ? {
        type: "heading",
        attrs: { level: toLevel(Number(level) - state.above) },
        ...(content.length > 0 && { content }),
      }
    : paragraph(content);
}

const toLevel = (level: number) =>
  Math.min(Math.max(level, 1), HEADING_LEVELS.length);

const isBlank = (node: PhrasingContent) =>
  node.type === "break" || (node.type === "text" && !node.value.trim());

const isLink = ({ type }: PhrasingContent) =>
  type === "link" || type === "linkReference";

const isImage = (node: PhrasingContent) =>
  node.type === "image" ||
  node.type === "imageReference" ||
  (node.type === "html" && IMAGE_TAG.test(node.value));

/**
 * Makes blocks of a line of text. An image divides it, and a file that it links to comes
 * below it. A link to a file that has the line for itself is only the file.
 */
function toLines(children: PhrasingContent[], state: State): JSONContent[] {
  const blocks: JSONContent[] = [];
  let line: PhrasingContent[] = [];
  let below: JSONContent[] = [];
  let hasText = false;
  let hasFiles = false;

  function endLine() {
    if (hasText) {
      // What is a block by now is only its text in here.
      const content = trimBreaks(
        tidySpaces(toInline(line, { ...state, getFile: undefined })),
      );
      blocks.push(...(content.length > 0 ? [paragraph(content)] : []));
    }
    blocks.push(...below);
    line = [];
    below = [];
    hasText = false;
  }

  for (const node of children) {
    const files: JSONContent[] = [];
    if (state.getFile) {
      toInline([node], { ...state, files });
    }
    hasFiles ||= files.length > 0;
    if (isImage(node) && files.length > 0) {
      endLine();
      blocks.push(...files);
    } else {
      line.push(node);
      below.push(...files);
      hasText ||= !isBlank(node) && !(isLink(node) && files.length > 0);
    }
  }
  if (hasFiles) {
    endLine();
    return blocks;
  }
  const content = toInline(children, state);
  return content.length > 0 ? [paragraph(content)] : [];
}

function toBlock(node: RootContent, state: State): JSONContent[] {
  switch (node.type) {
    case "paragraph":
      return toLines(node.children, state);
    case "heading": {
      const files: JSONContent[] = [];
      const content = toInline(node.children, { ...state, files });
      return [
        {
          type: "heading",
          attrs: { level: toLevel(node.depth - state.above) },
          ...(content.length > 0 && { content }),
        },
        ...files,
      ];
    }
    case "list": {
      const isChecklist = node.children.some(
        ({ checked }) => typeof checked === "boolean",
      );
      return [
        {
          type: isChecklist
            ? "taskList"
            : node.ordered
              ? "orderedList"
              : "bulletList",
          ...(node.ordered &&
            !isChecklist && {
              attrs: {
                start: Math.min(node.start ?? 1, 1_000_000),
                type: null,
              },
            }),
          content: node.children.map((item) =>
            toItem(item, isChecklist, state),
          ),
        },
      ];
    }
    case "blockquote": {
      const content = toBlocks(node.children, state);
      return content.length > 0 ? [toQuote(content)] : [];
    }
    case "code": {
      const language = /^[\w#+.-]{1,40}$/.exec(node.lang ?? "")?.[0] ?? null;
      return [
        {
          type: "codeBlock",
          attrs: { language },
          ...(node.value && { content: [{ type: "text", text: node.value }] }),
        },
      ];
    }
    case "thematicBreak":
      return [{ type: "horizontalRule" }];
    case "table": {
      const files: JSONContent[] = [];
      return [toTable(node, { ...state, files }), ...files];
    }
    case "html":
      if (node.value === CONTENTS) {
        return [{ type: "contents" }];
      }
      for (const [, tag] of node.value.matchAll(EMBEDDED)) {
        state.onLost?.("embedded", tag.toLowerCase());
      }
      return withoutComments(node.value)
        .split(IMAGE_TAG)
        .flatMap((part) => {
          const image = readImageTag(part);
          const value = image ? "" : stripHtml(part);
          return image
            ? toLines([image], state)
            : value
              ? [paragraph([{ type: "text", text: value }])]
              : [];
        });
    case "footnoteDefinition": {
      const [first, ...rest] = node.children;
      const label = { type: "text", value: `[${node.identifier}] ` } as const;
      return toBlocks(
        first?.type === "paragraph"
          ? [{ ...first, children: [label, ...first.children] }, ...rest]
          : [{ type: "paragraph", children: [label] }, ...node.children],
        state,
      );
    }
    default:
      return [];
  }
}

function toItem(
  { children, checked }: ListItem,
  isChecklist: boolean,
  state: State,
): JSONContent {
  const content = toBlocks(children, state);
  return {
    ...(isChecklist
      ? { type: "taskItem", attrs: { checked: checked === true } }
      : { type: "listItem" }),
    // Each item starts with a line of text.
    content:
      content[0]?.type === "paragraph" ? content : [paragraph(), ...content],
  };
}

/** A quote that starts with a word such as "[!NOTE]" is a callout. */
function toQuote([first, ...rest]: JSONContent[]): JSONContent {
  const quote = { type: "blockquote", content: [first, ...rest] };
  const [start, ...after] = first.content ?? [];
  if (first.type !== "paragraph" || start?.type !== "text" || start.marks) {
    return quote;
  }
  const value = start.text!;
  const alert = /^\[!([\w-]+)\]\s*/.exec(value);
  if (!alert) {
    return quote;
  }
  const text = value.slice(alert[0].length);
  const line = [...(text ? [{ type: "text", text }] : []), ...after];
  return {
    type: "callout",
    attrs: { icon: fromAlert(alert[1]) },
    content:
      line.length > 0 || rest.length === 0 ? [paragraph(line), ...rest] : rest,
  };
}

function toTable({ children, align }: Table, state: State): JSONContent {
  const columns = Math.max(1, ...children.map((row) => row.children.length));
  const rows = children.map((row) =>
    Array.from({ length: columns }, (_, column) =>
      toInline(row.children[column]?.children ?? [], state),
    ),
  );
  const hasHeader = rows[0].some((cell) => cell.length > 0) || !rows[1];
  return {
    type: "table",
    attrs: { widths: null },
    content: (hasHeader ? rows : rows.slice(1)).map((cells, row) => ({
      type: "tableRow",
      content: cells.map((cell, column) => ({
        type: hasHeader && row === 0 ? "tableHeader" : "tableCell",
        attrs: {
          colspan: 1,
          rowspan: 1,
          colwidth: null,
          align:
            ALIGNMENTS.find((alignment) => alignment === align?.[column]) ??
            null,
        },
        content: [paragraph(cell)],
      })),
    })),
  };
}
