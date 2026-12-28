import type { JSONContent } from "@tiptap/core";
import type { PhrasingContent } from "mdast";

import type { MarkdownContext } from "@/lib/markdown/to-markdown";

export const text = (value: string): PhrasingContent => ({
  type: "text",
  value,
});

// Those that Markdown does not have are around the others, whose signs then lie next to text.
const MARKS = [
  "underline",
  "highlight",
  "link",
  "bold",
  "italic",
  "strike",
] as const;

const getMark = (node: JSONContent, type: string) =>
  node.marks?.find((mark) => mark.type === type);

/** Nests the marks of a text, so that what lies next to each other shares them. */
export function toInline(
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
  if (type === "underline" || type === "highlight") {
    const tag = type === "underline" ? "u" : "mark";
    return [
      { type: "html", value: `<${tag}>` },
      ...children,
      { type: "html", value: `</${tag}>` },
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
export const toHtml = (nodes: PhrasingContent[]): string =>
  nodes
    .map((node) => {
      switch (node.type) {
        case "text":
          return escapeHtml(node.value);
        case "html":
          return node.value;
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

export const escapeAttribute = (value: string) =>
  escapeHtml(value).replaceAll(">", "&gt;").replaceAll('"', "&quot;");
