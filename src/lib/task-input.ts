import { parseDueDate } from "./due-date";
import { REPEATS, type Repeat } from "./repeat";

export const MAX_TITLE_LENGTH = 200;
export const MAX_NOTES_LENGTH = 5000;
export const MAX_LIST_NAME_LENGTH = 50;

export type TextResult = { text: string } | { error: string };

/** Trims a text and checks that it can be stored. */
export function parseText(
  value: unknown,
  maxLength: number,
  missingMessage?: string,
): TextResult {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text && missingMessage) {
    return { error: missingMessage };
  }
  // Counts code points, like char_length in PostgreSQL.
  if ([...text].length > maxLength) {
    return { error: `Use at most ${maxLength} characters.` };
  }
  if (text.includes("\0")) {
    return { error: "The text contains invalid characters." };
  }
  return { text };
}

export function parseListName(value: unknown): TextResult {
  return parseText(value, MAX_LIST_NAME_LENGTH, "Enter a name.");
}

export type TaskInput = {
  title: string;
  notes: string;
  /** Null for a task without a date, which cannot repeat. */
  dueDate: string | null;
  repeat: Repeat | null;
  listId: string | null;
};

/** Validates the fields of a task sent by a client. */
export function parseTask(input: unknown): TaskInput | { error: string } {
  const {
    title,
    notes = "",
    dueDate,
    repeat = null,
    listId = null,
  } = Object(input);
  const titleResult = parseText(title, MAX_TITLE_LENGTH, "Enter a task.");
  if ("error" in titleResult) {
    return titleResult;
  }
  const notesResult = parseText(notes, MAX_NOTES_LENGTH);
  if ("error" in notesResult) {
    return { error: `Notes: ${notesResult.error}` };
  }
  const date = parseDueDate(dueDate);
  // Leaving out the date by mistake is not the same as wanting none.
  if (!date && dueDate !== null) {
    return { error: "Enter a valid due date." };
  }
  if (repeat !== null && !REPEATS.includes(repeat)) {
    return { error: "Choose a valid repetition." };
  }
  if (repeat !== null && !date) {
    return { error: "A repeating task needs a due date." };
  }
  if (listId !== null && !isId(listId)) {
    return { error: "Choose a valid list." };
  }
  return {
    title: titleResult.text,
    notes: notesResult.text,
    dueDate: date,
    repeat,
    listId,
  };
}

/** Null takes the date away. */
export type TaskMove = { id: string; dueDate: string | null };

const MAX_MOVES = 1000;

/** Validates which tasks a client wants to move to which dates. */
export function parseTaskMoves(input: unknown): TaskMove[] | null {
  if (!Array.isArray(input) || input.length > MAX_MOVES) {
    return null;
  }
  const moves: TaskMove[] = [];
  for (const move of input) {
    const { id, dueDate } = Object(move);
    const date = parseDueDate(dueDate);
    if (!isId(id) || (!date && dueDate !== null)) {
      return null;
    }
    moves.push({ id, dueDate: date });
  }
  return moves;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
