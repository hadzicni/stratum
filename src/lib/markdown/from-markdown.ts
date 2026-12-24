import type { JSONContent } from "@tiptap/core";
import type {
  Definition,
  Html,
  Link,
  ListItem,
  Nodes,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from "mdast";
import { fromMarkdown as readMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

import { schema } from "@/lib/editor/content";
import { CALLOUT_ICON, HEADING_LEVELS } from "@/lib/editor/extensions";
import { isSafeLink } from "@/lib/editor/links";
import { findPageIcon } from "@/lib/page-icons";
import {
  MAX_PAGE_TITLE_LENGTH,
  normalizeTitle,
  parseEmoji,
} from "@/lib/page-input";

export type ImportedPage = {
  title: string;
  icon: string | null;
  /** Null if there is nothing below the title. */
  content: JSONContent | null;
};

type Context = {
  /** The ID of the page that a relative link leads to, if it is imported as well. */
  getPageId?: (url: string) => string | undefined;
};

type State = Context & {
  definitions: ReadonlyMap<string, Definition>;
  /** What to take off the level of each heading. */
  above: number;
};

/** Reads a page from Markdown. Its title is the first heading, or the given name. */
export function pageFromMarkdown(
  source: string,
  name: string,
  context: Context = {},
): ImportedPage {
  const { children } = readMarkdown(withoutFrontMatter(source), {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  }) satisfies Root;
  const [first] = children;
  const hasTitle = first?.type === "heading" && first.depth === 1;
  const { icon, rest } = splitIcon(
    normalizeTitle(hasTitle ? getPlainText(first) : name),
    // Any other emoji would no longer be seen, so it stays in the title.
    (emoji) => findPageIcon(emoji) !== undefined,
  );
  const content = toBlocks(hasTitle ? children.slice(1) : children, {
    ...context,
    definitions: new Map(
      children.flatMap((node) =>
        node.type === "definition" ? [[node.identifier, node]] : [],
      ),
    ),
    above: hasTitle ? 1 : 0,
  });
  return {
    title: truncate(rest),
    icon,
    content: content.length > 0 ? { type: "doc", content } : null,
  };
}

const truncate = (title: string) =>
  [...title].slice(0, MAX_PAGE_TITLE_LENGTH).join("");

/** Other apps keep their own values between two lines of dashes at the start. */
const withoutFrontMatter = (source: string) =>
  source
    .replace(/^\uFEFF/, "")
    .replace(/^---[ \t]*\r?\n(?:[^\n]*\n)*?---[ \t]*(?:\r?\n|$)/, "");

/** Finds an emoji and a space at the start of a text. */
function splitIcon(
  value: string,
  accepts: (emoji: string) => boolean = () => true,
): { icon: string | null; rest: string } {
  const [start] = value.split(" ", 1);
  const emoji = parseEmoji(start);
  const icon = emoji && accepts(emoji) ? emoji : null;
  return { icon, rest: icon ? value.slice(start.length).trimStart() : value };
}

const getPlainText = (node: Nodes): string =>
  "value" in node
    ? node.type === "html"
      ? ""
      : node.value
    : "children" in node
      ? node.children.map(getPlainText).join("")
      : node.type === "break"
        ? " "
        : "";

const paragraph = (content: JSONContent[] = []): JSONContent =>
  content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };

const DETAILS =
  /^\s*<details(\s[^>]*)?>\s*(?:<summary[^>]*>([^]*?)<\/summary>)?/i;

const html = (value: string): Html => ({ type: "html", value });

function toBlocks(source: RootContent[], state: State): JSONContent[] {
  const nodes = [...source];
  const blocks: JSONContent[] = [];
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    const details = node.type === "html" ? DETAILS.exec(node.value) : null;
    if (!details) {
      blocks.push(...toBlock(node, state));
      continue;
    }
    const end = findDetailsEnd(nodes, index);
    const last = nodes[end.index] as Html | undefined;
    const [start, attributes = "", summary = ""] = details;
    const { value } = node as { value: string };
    blocks.push({
      type: "toggle",
      attrs: { open: /\bopen\b/i.test(attributes) },
      content: [
        toSummary(summary, state),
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

const HTML_MARKS: Record<string, "strong" | "emphasis" | "delete"> = {
  strong: "strong",
  b: "strong",
  em: "emphasis",
  i: "emphasis",
  del: "delete",
  s: "delete",
};

/** Reads formatted text from HTML, which Markdown leaves as it is. */
function parseHtml(value: string): PhrasingContent[] {
  const result: PhrasingContent[] = [];
  const open = [{ name: "", children: result }];
  for (const part of value.split(/(<\/?[a-z][^<>]*>)/i)) {
    const { children } = open.at(-1)!;
    const tag = /^<(\/?)([a-z]\w*)/i.exec(part);
    if (!tag) {
      const text = stripTags(part);
      const isCode = open.some(({ name }) => name === "code");
      children.push({ type: isCode ? "inlineCode" : "text", value: text });
      continue;
    }
    const name = tag[2].toLowerCase();
    if (tag[1]) {
      const at = open.findLastIndex((element) => element.name === name);
      if (at > 0) {
        open.length = at;
        continue;
      }
    } else if (HTML_MARKS[name] || name === "a" || name === "code") {
      const inside: PhrasingContent[] = [];
      if (HTML_MARKS[name]) {
        children.push({ type: HTML_MARKS[name], children: inside });
      } else if (name === "a") {
        const url = /\shref="([^"]*)"/i.exec(part)?.[1] ?? "";
        children.push({
          type: "link",
          url: decodeEntities(url),
          children: inside as Link["children"],
        });
      }
      open.push({ name, children: name === "code" ? children : inside });
      continue;
    }
    children.push({ type: "text", value: " " });
  }
  return result;
}

/** Leaves one space between words, as HTML does, and none around the text. */
function tidySpaces(content: JSONContent[]): JSONContent[] {
  const result: JSONContent[] = [];
  let isSpace = true;
  for (const node of content) {
    if (node.type !== "text") {
      result.push(node);
      isSpace = false;
      continue;
    }
    const text = node
      .text!.replace(/\s+/g, " ")
      .slice(isSpace && /^\s/.test(node.text!) ? 1 : 0);
    if (text) {
      result.push({ ...node, text });
      isSpace = text.endsWith(" ");
    }
  }
  const last = result.at(-1);
  if (isSpace && last) {
    result.pop();
    const text = last.text!.trimEnd();
    result.push(...(text ? [{ ...last, text }] : []));
  }
  return result;
}

const toLevel = (level: number) =>
  Math.min(Math.max(level, 1), HEADING_LEVELS.length);

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
};

/** Without a pattern, which would take long for a lot of spaces. */
const joinLines = (value: string) =>
  value
    .split("\n")
    .map((line, index, { length }) => {
      const end = index < length - 1 ? line.trimEnd() : line;
      return index > 0 ? end.trimStart() : end;
    })
    .join(" ");

const decodeEntities = (value: string) =>
  value.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name) => ENTITIES[name]);

const stripTags = (value: string) =>
  decodeEntities(
    value.replace(/<!--[^]*?(?:-->|$)/g, "").replace(/<\/?[a-z][^<>]*>/gi, " "),
  );

const stripHtml = (value: string) =>
  stripTags(value).replace(/\s+/g, " ").trim();

function toBlock(node: RootContent, state: State): JSONContent[] {
  const inline = (children: PhrasingContent[]) => toInline(children, state);
  switch (node.type) {
    case "paragraph": {
      const content = inline(node.children);
      return content.length > 0 ? [paragraph(content)] : [];
    }
    case "heading": {
      const content = inline(node.children);
      return [
        {
          type: "heading",
          attrs: { level: toLevel(node.depth - state.above) },
          ...(content.length > 0 && { content }),
        },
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
    case "table":
      return [toTable(node, state)];
    case "html": {
      const value = stripHtml(node.value);
      return value ? [paragraph([{ type: "text", text: value }])] : [];
    }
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

const ALERTS: Record<string, string> = {
  note: CALLOUT_ICON,
  tip: CALLOUT_ICON,
  important: "❗",
  warning: "⚠️",
  caution: "🛑",
};

/** A quote that starts with an emoji, or with a word such as "[!NOTE]", is a callout. */
function toQuote([first, ...rest]: JSONContent[]): JSONContent {
  const quote = { type: "blockquote", content: [first, ...rest] };
  const [start, ...after] = first.content ?? [];
  if (first.type !== "paragraph" || start?.type !== "text" || start.marks) {
    return quote;
  }
  const value = start.text!;
  const alert = /^\[!(\w+)\]\s*/.exec(value);
  const { icon, rest: remaining } = splitIcon(value);
  const callout = alert
    ? {
        icon: ALERTS[alert[1].toLowerCase()] ?? CALLOUT_ICON,
        text: value.slice(alert[0].length),
      }
    : icon
      ? { icon, text: remaining }
      : undefined;
  if (!callout) {
    return quote;
  }
  const line = [
    ...(callout.text ? [{ type: "text", text: callout.text }] : []),
    ...after,
  ];
  return {
    type: "callout",
    attrs: { icon: callout.icon },
    content:
      line.length > 0 || rest.length === 0 ? [paragraph(line), ...rest] : rest,
  };
}

function toTable({ children }: Table, state: State): JSONContent {
  const columns = Math.max(1, ...children.map((row) => row.children.length));
  const rows = children.map((row) =>
    Array.from({ length: columns }, (_, column) =>
      toInline(row.children[column]?.children ?? [], state),
    ),
  );
  const hasHeader = rows[0].some((cell) => cell.length > 0) || !rows[1];
  return {
    type: "table",
    content: (hasHeader ? rows : rows.slice(1)).map((cells, row) => ({
      type: "tableRow",
      content: cells.map((cell) => ({
        type: hasHeader && row === 0 ? "tableHeader" : "tableCell",
        attrs: { colspan: 1, rowspan: 1, colwidth: null },
        content: [paragraph(cell)],
      })),
    })),
  };
}

type Mark = { type: string; attrs?: Record<string, unknown> };

const MARKS: Record<string, string> = {
  strong: "bold",
  emphasis: "italic",
  delete: "strike",
};

function toInline(children: PhrasingContent[], state: State): JSONContent[] {
  const result: JSONContent[] = [];

  function addText(value: string, marks: Mark[]) {
    const last = result.at(-1);
    if (!value) {
      return;
    }
    const sorted = sortMarks(marks);
    if (last?.type === "text" && isEqual(last.marks, sorted)) {
      last.text += value;
    } else {
      result.push({
        type: "text",
        text: value,
        ...(sorted.length > 0 && { marks: sorted }),
      });
    }
  }

  function addLink(url: string, children: PhrasingContent[], marks: Mark[]) {
    const id = state.getPageId?.(url);
    if (id) {
      const title = truncate(children.map(getPlainText).join(""));
      result.push({ type: "pageMention", attrs: { id, title } });
    } else {
      visit(
        children,
        isSafeLink(url)
          ? [...marks, { type: "link", attrs: { href: url } }]
          : marks,
      );
    }
  }

  function visit(nodes: PhrasingContent[], marks: Mark[]) {
    for (const node of nodes) {
      switch (node.type) {
        case "text":
          addText(joinLines(node.value), marks);
          break;
        case "inlineCode":
          // Nothing else can be on code, and an address says more.
          addText(
            node.value,
            marks.some(({ type }) => type === "link")
              ? marks
              : [{ type: "code" }],
          );
          break;
        case "break":
          result.push({ type: "hardBreak" });
          break;
        case "html":
          if (/^<br\s*\/?>$/i.test(node.value)) {
            result.push({ type: "hardBreak" });
          }
          break;
        case "strong":
        case "emphasis":
        case "delete":
          visit(node.children, [...marks, { type: MARKS[node.type] }]);
          break;
        case "link":
          addLink(node.url, node.children, marks);
          break;
        case "linkReference": {
          const url = state.definitions.get(node.identifier)?.url;
          if (url) {
            addLink(url, node.children, marks);
          } else {
            visit(node.children, marks);
          }
          break;
        }
        // There are no images, so what is left is a link to them.
        case "image":
          addLink(
            node.url,
            [{ type: "text", value: node.alt || "Image" }],
            marks,
          );
          break;
        case "imageReference":
          addLink(
            state.definitions.get(node.identifier)?.url ?? "",
            [{ type: "text", value: node.alt || "Image" }],
            marks,
          );
          break;
        case "footnoteReference":
          addText(`[${node.identifier}]`, marks);
          break;
      }
    }
  }

  visit(children, []);
  return result;
}

const MARK_ORDER = Object.keys(schema.marks);

/** The editor only takes marks in their own order, and each of them once. */
const sortMarks = (marks: Mark[]): Mark[] =>
  [...new Map(marks.map((mark) => [mark.type, mark])).values()].sort(
    (a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type),
  );

const isEqual = (a: Mark[] = [], b: Mark[]) =>
  JSON.stringify(a) === JSON.stringify(b);
