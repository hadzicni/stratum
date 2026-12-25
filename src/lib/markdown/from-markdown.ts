import type { JSONContent } from "@tiptap/core";
import type {
  Definition,
  Html,
  Image,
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
import { HEADING_LEVELS } from "@/lib/editor/extensions";
import { isImageWidth } from "@/lib/editor/file-blocks";
import { isSafeLink } from "@/lib/editor/links";
import { fromAlert } from "@/lib/markdown/alerts";
import { findPageIcon } from "@/lib/pages/page-icons";
import { MAX_PAGE_TITLE_LENGTH, normalizeTitle } from "@/lib/pages/page-input";

export type ImportedPage = {
  title: string;
  icon: string | null;
  /** The ID of the file that is its cover, if that is imported as well. */
  coverId: string | null;
  /** Null if there is nothing below the title. */
  content: JSONContent | null;
};

/** How a text shows a file. */
export type FileUse = {
  /** The description of an image, or what the link to a file says. */
  text: string;
  isImage: boolean;
  /** Undefined if the text says nothing about it. */
  width?: number;
};

type Context = {
  /** The ID of the page that a relative link leads to, if it is imported as well. */
  getPageId?: (url: string) => string | undefined;
  /** The block of the file that a relative link leads to, if it is imported as well. */
  getFile?: (url: string, use: FileUse) => JSONContent | undefined;
};

type State = Context & {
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
  const { icon, cover, text } = splitFrontMatter(source);
  const { children } = readMarkdown(text, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  }) satisfies Root;
  const [first] = children;
  const hasTitle = first?.type === "heading" && first.depth === 1;
  const content = toBlocks(hasTitle ? children.slice(1) : children, {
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
    title: truncate(normalizeTitle(hasTitle ? getPlainText(first) : name)),
    icon,
    coverId: cover
      ? (context.getFile?.(cover, { text: "", isImage: true })?.attrs?.id ??
        null)
      : null,
    content: content.length > 0 ? { type: "doc", content } : null,
  };
}

const truncate = (title: string) =>
  [...title].slice(0, MAX_PAGE_TITLE_LENGTH).join("");

/** Takes off the values between two lines of dashes at the start, and finds the icon and cover there. */
function splitFrontMatter(source: string): {
  icon: string | null;
  cover?: string;
  text: string;
} {
  const text = source.replace(/^\uFEFF/, "");
  const [values = ""] =
    /^---[ \t]*\r?\n(?:[^\n]*\n)*?---[ \t]*(?:\r?\n|$)/.exec(text) ?? [];
  const icon = /^icon:[ \t]*([a-z-]+)[ \t]*\r?$/m.exec(values)?.[1];
  const cover = /^cover:[ \t]*(\S+)[ \t]*\r?$/m.exec(values)?.[1];
  return {
    cover,
    // Other apps have icons of their own.
    icon: findPageIcon(icon)?.id ?? null,
    text: text.slice(values.length),
  };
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

const withoutComments = (value: string) =>
  value.replace(/<!--[^]*?(?:-->|$)/g, "");

const stripTags = (value: string) =>
  decodeEntities(withoutComments(value).replace(/<\/?[a-z][^<>]*>/gi, " "));

const stripHtml = (value: string) =>
  stripTags(value).replace(/\s+/g, " ").trim();

const IMAGE_TAG = /(<img\b[^<>]*>)/i;

/** Reads an image from HTML, where it can have a width. */
function readImageTag(tag: string): (Image & { width?: number }) | null {
  const get = (name: string) =>
    decodeEntities(
      new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i")
        .exec(tag)
        ?.slice(1)
        .find((value) => value !== undefined) ?? "",
    );
  const url = get("src");
  const width = Number(/^(\d{2,3})%$/.exec(get("width"))?.[1]);
  return IMAGE_TAG.test(tag) && url
    ? {
        type: "image",
        url,
        alt: get("alt"),
        ...(isImageWidth(width) && { width }),
      }
    : null;
}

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

function trimBreaks(content: JSONContent[]): JSONContent[] {
  const isText = ({ type }: JSONContent) => type !== "hardBreak";
  const start = content.findIndex(isText);
  return start < 0
    ? []
    : content.slice(start, content.findLastIndex(isText) + 1);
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

type ImageLike = Pick<Image, "url" | "alt"> & { width?: number };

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
      const text = children.map(getPlainText).join("");
      const file = state.getFile?.(url, { text, isImage: false });
      if (file) {
        state.files.push(file);
      }
      visit(
        children,
        isSafeLink(url)
          ? [...marks, { type: "link", attrs: { href: url } }]
          : marks,
      );
    }
  }

  function addImage({ url, alt, width }: ImageLike, marks: Mark[]) {
    const use = { text: alt ?? "", isImage: true, width };
    const file = state.getFile?.(url, use);
    if (file) {
      state.files.push(file);
    } else {
      // Those of other sites stay there, so what is left is a link to them.
      addLink(url, [{ type: "text", value: alt || "Image" }], marks);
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
        case "html": {
          const image = readImageTag(node.value);
          if (image) {
            addImage(image, marks);
          } else if (/^<br\s*\/?>$/i.test(node.value)) {
            result.push({ type: "hardBreak" });
          }
          break;
        }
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
        case "image":
          addImage(node, marks);
          break;
        case "imageReference":
          addImage(
            {
              url: state.definitions.get(node.identifier)?.url ?? "",
              alt: node.alt,
            },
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
