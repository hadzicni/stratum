import type { JSONContent } from "@tiptap/core";
import type { Image, Nodes, PhrasingContent } from "mdast";

import { schema } from "@/lib/editor/content";
import { isSafeLink } from "@/lib/editor/links";
import type { State } from "@/lib/markdown/from-markdown";
import { HTML_ONLY_MARKS, readImageTag } from "@/lib/markdown/html";
import { MAX_PAGE_TITLE_LENGTH } from "@/lib/pages/page-input";

export const truncate = (title: string) =>
  [...title].slice(0, MAX_PAGE_TITLE_LENGTH).join("");

export const getPlainText = (node: Nodes): string =>
  "value" in node
    ? node.type === "html"
      ? ""
      : node.value
    : "children" in node
      ? node.children.map(getPlainText).join("")
      : node.type === "break"
        ? " "
        : "";

/** Leaves one space between words, as HTML does, and none around the text. */
export function tidySpaces(content: JSONContent[]): JSONContent[] {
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

/** Without a pattern, which would take long for a lot of spaces. */
const joinLines = (value: string) =>
  value
    .split("\n")
    .map((line, index, { length }) => {
      const end = index < length - 1 ? line.trimEnd() : line;
      return index > 0 ? end.trimStart() : end;
    })
    .join(" ");

export function trimBreaks(content: JSONContent[]): JSONContent[] {
  const isText = ({ type }: JSONContent) => type !== "hardBreak";
  const start = content.findIndex(isText);
  return start < 0
    ? []
    : content.slice(start, content.findLastIndex(isText) + 1);
}

type Mark = { type: string; attrs?: Record<string, unknown> };

const MARKS: Record<string, string> = {
  strong: "bold",
  emphasis: "italic",
  delete: "strike",
};

type ImageLike = Pick<Image, "url" | "alt" | "title"> & { width?: number };

export function toInline(
  children: PhrasingContent[],
  state: State,
): JSONContent[] {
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

  function addLink(
    url: string,
    children: PhrasingContent[],
    marks: Mark[],
    what: "link" | "file" = "link",
  ) {
    const id = state.getPageId?.(url);
    if (id) {
      const title = truncate(children.map(getPlainText).join(""));
      result.push({ type: "pageMention", attrs: { id, title } });
    } else {
      const text = children.map(getPlainText).join("");
      const isSafe: boolean = isSafeLink(url);
      const file = state.getFile?.(url, { text, isImage: false });
      if (file) {
        state.files.push(file);
      } else if (state.getFile && url && !isSafe) {
        state.onLost?.(url.startsWith("#") ? "heading" : what, url);
      }
      visit(
        children,
        isSafe ? [...marks, { type: "link", attrs: { href: url } }] : marks,
      );
    }
  }

  function addImage({ url, alt, title, width }: ImageLike, marks: Mark[]) {
    const use = {
      text: alt ?? "",
      caption: title ?? "",
      isImage: true,
      width,
    };
    const file = state.getFile?.(url, use);
    if (file) {
      state.files.push(file);
    } else {
      // Those of other sites stay there, so what is left is a link to them.
      addLink(url, [{ type: "text", value: alt || "Image" }], marks, "file");
    }
  }

  function visit(nodes: PhrasingContent[], outside: Mark[]) {
    /** What was opened by HTML, which goes on until it is closed. */
    let open: Mark[] = [];
    for (const node of nodes) {
      const marks = [...outside, ...open];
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
            break;
          }
          const [, end, tag = ""] = /^<(\/?)(\w+)/.exec(node.value) ?? [];
          const type = HTML_ONLY_MARKS[tag.toLowerCase()];
          if (type) {
            open = open.filter((mark) => mark.type !== type);
            if (!end) {
              open.push({ type });
            }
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
              title: state.definitions.get(node.identifier)?.title,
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
