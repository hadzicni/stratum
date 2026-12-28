import { isDueTime, parseDueDate } from "@/lib/dates/due-date";
import { parseRepeat, type Repeat } from "@/lib/dates/repeat";
import { isId } from "@/lib/id";
import type { StoredFile } from "@/lib/files/files";
import { parseNotes, type Notes } from "@/lib/tasks/notes";
import { isPriority, type Priority } from "@/lib/tasks/priority";

export const MAX_TITLE_LENGTH = 200;
export const MAX_LIST_NAME_LENGTH = 50;
export const MAX_STATUS_TITLE_LENGTH = 30;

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

export function parseStatusTitle(value: unknown): TextResult {
  return parseText(value, MAX_STATUS_TITLE_LENGTH, "Enter a name.");
}

/** A part of a task. Steps have an order, but no date and no notes. */
export type Step = { id: string; title: string; done: boolean };

export const MAX_STEPS = 50;

/** Validates the steps sent by a client, and leaves out those without a text. */
export function parseSteps(input: unknown): Step[] | { error: string } {
  if (!Array.isArray(input)) {
    return { error: "Enter valid steps." };
  }
  const steps: Step[] = [];
  const ids = new Set<string>();
  for (const step of input) {
    const { id, title, done } = Object(step);
    const result = parseText(title, MAX_TITLE_LENGTH);
    if (!isId(id) || ids.has(id) || typeof done !== "boolean") {
      return { error: "Enter valid steps." };
    }
    if ("error" in result) {
      return { error: `Steps: ${result.error}` };
    }
    ids.add(id);
    if (result.text) {
      steps.push({ id, title: result.text, done });
    }
  }
  return steps.length > MAX_STEPS
    ? { error: `Use at most ${MAX_STEPS} steps.` }
    : steps;
}

/** How many files a task can have. */
export const MAX_TASK_FILES = 20;

/** Checks which files a task has. What they are called is up to the server. */
function parseFiles(input: unknown): StoredFile[] | { error: string } {
  if (
    !Array.isArray(input) ||
    !input.every((file) => isId(Object(file).id)) ||
    new Set(input.map(({ id }) => id)).size < input.length
  ) {
    return { error: "Choose valid files." };
  }
  return input.length > MAX_TASK_FILES
    ? { error: `A task has room for ${MAX_TASK_FILES} files.` }
    : input;
}

export type TaskInput = {
  title: string;
  notes: Notes | null;
  /** Null for a task without a date, which cannot repeat. */
  dueDate: string | null;
  /** Such as "14:30". Left out where it stays as it is. */
  dueTime?: string | null;
  repeat: Repeat | null;
  listId: string | null;
  /** Left out where it stays as it is. */
  projectId?: string | null;
  /** Left out where it stays as it is, which is none for a new task. */
  priority?: Priority;
  /** Left out where they stay as they are. */
  steps?: Step[];
  /** Left out where they stay as they are. */
  files?: StoredFile[];
  /** The IDs of the tasks that come first. Left out where they stay as they are. */
  waitsFor?: string[];
};

export const MAX_WAITS_FOR = 20;

/** Validates the fields of a task sent by a client. */
export function parseTask(input: unknown): TaskInput | { error: string } {
  const {
    title,
    notes = null,
    dueDate,
    dueTime,
    repeat = null,
    listId = null,
    projectId,
    priority,
    steps,
    files,
    waitsFor,
  } = Object(input);
  const titleResult = parseText(title, MAX_TITLE_LENGTH, "Enter a task.");
  if ("error" in titleResult) {
    return titleResult;
  }
  const parsedNotes = parseNotes(notes);
  if (parsedNotes && "error" in parsedNotes) {
    return parsedNotes;
  }
  const date = parseDueDate(dueDate);
  // Leaving out the date by mistake is not the same as wanting none.
  if (!date && dueDate !== null) {
    return { error: "Enter a valid due date." };
  }
  if (dueTime != null && !isDueTime(dueTime)) {
    return { error: "Choose a valid time." };
  }
  if (repeat !== null && !parseRepeat(repeat)) {
    return { error: "Choose a valid repetition." };
  }
  if (repeat !== null && !date) {
    return { error: "A repeating task needs a due date." };
  }
  if (listId !== null && !isId(listId)) {
    return { error: "Choose a valid list." };
  }
  if (projectId != null && !isId(projectId)) {
    return { error: "Choose a valid project." };
  }
  if (priority !== undefined && !isPriority(priority)) {
    return { error: "Choose a valid priority." };
  }
  const parsedSteps = steps === undefined ? undefined : parseSteps(steps);
  if (parsedSteps && "error" in parsedSteps) {
    return parsedSteps;
  }
  const parsedFiles = files === undefined ? undefined : parseFiles(files);
  if (parsedFiles && "error" in parsedFiles) {
    return parsedFiles;
  }
  if (
    waitsFor !== undefined &&
    !(Array.isArray(waitsFor) && waitsFor.every(isId))
  ) {
    return { error: "Choose valid tasks to wait for." };
  }
  if (waitsFor?.length > MAX_WAITS_FOR) {
    return { error: `A task can wait for ${MAX_WAITS_FOR} others at most.` };
  }
  return {
    title: titleResult.text,
    notes: parsedNotes,
    dueDate: date,
    // Without a date, there is no time either.
    ...((dueTime !== undefined || !date) && {
      dueTime: date ? dueTime : null,
    }),
    repeat,
    listId,
    ...(projectId !== undefined && { projectId }),
    ...(priority !== undefined && { priority }),
    ...(parsedSteps && { steps: parsedSteps }),
    ...(parsedFiles && { files: parsedFiles }),
    ...(waitsFor && { waitsFor }),
  };
}

/** Null takes the date away. */
export type TaskMove = { id: string; dueDate: string | null };
