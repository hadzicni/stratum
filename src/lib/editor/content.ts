import { getSchema, type JSONContent } from "@tiptap/core";
import { Node, type Attrs } from "@tiptap/pm/model";

import {
  isAlt,
  isFileName,
  isFileSize,
  isImageSide,
  isImageWidth,
} from "@/lib/editor/blocks/file-attributes";
import { isCardTitle, isWebLink } from "@/lib/editor/blocks/link-card";
import { contentExtensions, HEADING_LEVELS } from "@/lib/editor/extensions";
import { isSafeLink } from "@/lib/editor/links";
import { MAX_LIST_START } from "@/lib/editor/lists-and-links";
import { ALIGNMENTS, COLUMN_WIDTH } from "@/lib/editor/table";
import { isId } from "@/lib/id";
import { findPageIcon } from "@/lib/pages/page-icons";
import { MAX_TITLE_LENGTH } from "@/lib/tasks/task-input";

/** The size of a page as JSON, about 100 printed pages of text. */
export const MAX_CONTENT_LENGTH = 500_000;
const MAX_DEPTH = 60;

export const schema = getSchema(contentExtensions);

type AttributeCheck = (attrs: Attrs) => boolean;

const isIntegerBetween = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;

/** Counts like the check of a title, where an emoji is one character. */
const isTitle = (value: unknown) =>
  typeof value === "string" && [...value].length <= MAX_TITLE_LENGTH;

const isMention: AttributeCheck = ({ id, title }) => isId(id) && isTitle(title);

const isCell: AttributeCheck = ({ colspan, rowspan, colwidth, align }) =>
  colspan === 1 &&
  rowspan === 1 &&
  colwidth === null &&
  ALIGNMENTS.includes(align);

const isWidths = (widths: unknown) =>
  widths === null ||
  (Array.isArray(widths) &&
    widths.length <= 100 &&
    widths.every((width) =>
      isIntegerBetween(width, COLUMN_WIDTH.min, COLUMN_WIDTH.max),
    ));

const CHECKS: Record<string, AttributeCheck> = {
  heading: ({ level }) => HEADING_LEVELS.includes(level),
  orderedList: ({ start, type }) =>
    isIntegerBetween(start, 0, MAX_LIST_START) &&
    (type === null || /^[1aAiI]$/.test(type)),
  codeBlock: ({ language }) =>
    language === null ||
    (typeof language === "string" && /^[\w#+.-]{1,40}$/.test(language)),
  taskItem: ({ checked }) => typeof checked === "boolean",
  callout: ({ icon }) => findPageIcon(icon) !== undefined,
  toggle: ({ open }) => typeof open === "boolean",
  table: ({ widths }) => isWidths(widths),
  tableCell: isCell,
  tableHeader: isCell,
  image: ({ id, alt, caption, width, naturalWidth, naturalHeight }) =>
    isId(id) &&
    isAlt(alt) &&
    isAlt(caption) &&
    isImageWidth(width) &&
    isImageSide(naturalWidth) &&
    isImageSide(naturalHeight),
  linkCard: ({ href, title, description }) =>
    isWebLink(href) && isCardTitle(title) && isAlt(description),
  file: ({ id, name, size }) =>
    isId(id) && isFileName(name) && isFileSize(size),
  task: ({ id, text }) => (id === null || isId(id)) && isTitle(text),
  pageMention: isMention,
  taskMention: isMention,
  link: ({ href }) => isSafeLink(href),
};

/** Whether the value is nested so deeply that handling it could fail. */
function isTooDeep(value: unknown): boolean {
  let level: unknown[] = [value];
  for (let depth = 0; level.length > 0; depth += 1) {
    if (depth > MAX_DEPTH) {
      return true;
    }
    level = level.flatMap((item) =>
      typeof item === "object" && item !== null ? Object.values(item) : [],
    );
  }
  return false;
}

/** Removes characters that PostgreSQL cannot store. */
const clean = (text: string) => text.toWellFormed().replaceAll("\0", "\uFFFD");

function cleanText(node: JSONContent): JSONContent {
  return {
    ...node,
    ...(node.text !== undefined && { text: clean(node.text) }),
    ...(node.attrs && {
      attrs: Object.fromEntries(
        Object.entries(node.attrs).map(([name, value]) => [
          name,
          typeof value === "string" ? clean(value) : value,
        ]),
      ),
    }),
    ...(node.content && { content: node.content.map(cleanText) }),
  };
}

/** What the search finds of something that is not text itself. */
function getLeafText({ type, attrs }: Node): string {
  switch (type.name) {
    case "hardBreak":
      return "\n";
    case "image":
      return [attrs.alt, attrs.caption].filter(Boolean).join("\n");
    case "file":
      return attrs.name;
    case "linkCard":
      return [attrs.title, attrs.description, attrs.href]
        .filter(Boolean)
        .join("\n");
    default:
      return "";
  }
}

export type PageContent = {
  /** The document, reduced to what the editor knows. */
  content: JSONContent;
  /** Its words, for the search. */
  text: string;
};

/** Checks the content of a page as sent by a browser. */
export function parsePageContent(
  json: unknown,
): PageContent | { error: string } {
  if (typeof json !== "string") {
    return { error: "Invalid page content." };
  }
  if (json.length > MAX_CONTENT_LENGTH) {
    return { error: "This page is too long. Move a part of it to a new page." };
  }
  try {
    const value: unknown = JSON.parse(json);
    if (isTooDeep(value)) {
      return { error: "This page is nested too deeply." };
    }
    const doc = Node.fromJSON(schema, value);
    if (doc.type !== schema.topNodeType) {
      return { error: "Invalid page content." };
    }
    doc.check();
    doc.descendants((node) => {
      for (const { type, attrs } of [node, ...node.marks]) {
        if (CHECKS[type.name]?.(attrs) === false) {
          throw new RangeError(`Invalid attributes for ${type.name}.`);
        }
      }
    });
    return {
      content: cleanText(doc.toJSON()),
      text: clean(doc.textBetween(0, doc.content.size, "\n", getLeafText)),
    };
  } catch {
    return { error: "Invalid page content." };
  }
}
