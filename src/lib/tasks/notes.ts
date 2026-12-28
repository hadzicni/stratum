import { isSafeLink } from "@/lib/editor/links";

export const MAX_NOTES_LENGTH = 5000;
/** More of these than characters would only be empty. */
const MAX_LINES = 500;
export const MAX_LIST_NUMBER = 1_000_000;

/** The formats that a text in notes can have. */
export const NOTE_FORMATS = ["bold", "italic", "strike", "code"] as const;

type NoteMark =
  | { type: (typeof NOTE_FORMATS)[number] }
  | { type: "link"; attrs: { href: string } };

export type NoteText = { type: "text"; text: string; marks?: NoteMark[] };
export type NoteLine = { type: "paragraph"; content?: NoteText[] };
type NoteItem = { type: "listItem"; content: [NoteLine] };
export type NoteBlock =
  | NoteLine
  | { type: "bulletList"; content: NoteItem[] }
  | { type: "orderedList"; attrs: { start: number }; content: NoteItem[] };

/** The notes of a task: a small part of what a page can have, in the same form. */
export type Notes = { type: "doc"; content: NoteBlock[] };

const INVALID = { error: "The notes contain something that cannot be stored." };

/**
 * Validates notes sent by a client, and leaves out empty lines at the end. Null if nothing is
 * left. It is done without the editor, since what calls it is also in the browser.
 */
export function parseNotes(value: unknown): Notes | null | { error: string } {
  if (value === null) {
    return null;
  }
  const doc = readNode(value, "doc");
  const blocks = doc && readAll(doc.content, readBlock);
  if (!blocks) {
    return INVALID;
  }
  while (blocks.length > 0 && !getText(blocks.at(-1)!).trim()) {
    blocks.pop();
  }
  const notes: Notes = { type: "doc", content: blocks };
  if ([...getNotesText(notes)].length > MAX_NOTES_LENGTH) {
    return { error: `Notes: Use at most ${MAX_NOTES_LENGTH} characters.` };
  }
  return blocks.length > 0 ? notes : null;
}

type Values = Record<string, unknown>;

const readNode = (value: unknown, type: string): Values | null => {
  const node = Object(value) as Values;
  return node.type === type ? node : null;
};

/** Reads each of them, or returns null if one is not valid. */
function readAll<T>(
  values: unknown,
  read: (value: unknown) => T | null,
): T[] | null {
  if (!Array.isArray(values) || values.length > MAX_LINES) {
    return null;
  }
  const items = values.map(read);
  return items.includes(null) ? null : (items as T[]);
}

function readBlock(value: unknown): NoteBlock | null {
  const { type, attrs, content } = Object(value) as Values;
  if (type === "paragraph") {
    return readLine(value);
  }
  const items = readAll(content, readItem);
  if (!items?.length) {
    return null;
  }
  if (type === "bulletList") {
    return { type, content: items };
  }
  const { start } = Object(attrs) as Values;
  return type === "orderedList" &&
    typeof start === "number" &&
    Number.isInteger(start) &&
    start >= 0 &&
    start <= MAX_LIST_NUMBER
    ? { type, attrs: { start }, content: items }
    : null;
}

function readItem(value: unknown): NoteItem | null {
  const lines = readAll(readNode(value, "listItem")?.content, readLine);
  return lines?.length === 1 ? { type: "listItem", content: [lines[0]] } : null;
}

function readLine(value: unknown): NoteLine | null {
  const line = readNode(value, "paragraph");
  const content = line && readAll(line.content ?? [], readText);
  return (
    content && {
      type: "paragraph",
      ...(content.length > 0 && { content }),
    }
  );
}

function readText(value: unknown): NoteText | null {
  const { text, marks = [] } = readNode(value, "text") ?? {};
  const read = readAll(marks, readMark);
  return typeof text === "string" && text && !text.includes("\0") && read
    ? { type: "text", text, ...(read.length > 0 && { marks: read }) }
    : null;
}

function readMark(value: unknown): NoteMark | null {
  const { type, attrs } = Object(value) as Values;
  if (type === "link") {
    const { href } = Object(attrs) as Values;
    return isSafeLink(href) ? { type, attrs: { href } } : null;
  }
  const format = NOTE_FORMATS.find((format) => format === type);
  return format ? { type: format } : null;
}

const getLines = (block: NoteBlock): NoteLine[] =>
  block.type === "paragraph"
    ? [block]
    : block.content.map(({ content: [line] }) => line);

const getText = (block: NoteBlock): string =>
  getLines(block)
    .map(({ content = [] }) => content.map(({ text }) => text).join(""))
    .join("\n");

/** The text of notes without its formats, one line for each. */
export const getNotesText = (notes: Notes | null): string =>
  notes?.content.map(getText).join("\n") ?? "";

/** Makes notes of a text without formats. */
export const toNotes = (text: string): Notes => ({
  type: "doc",
  content: text.split("\n").map((line) => ({
    type: "paragraph",
    ...(line && { content: [{ type: "text", text: line }] }),
  })),
});
