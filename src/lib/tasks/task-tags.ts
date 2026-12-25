import { completeList, parseListTag, suggestLists } from "@/lib/tasks/list-tag";
import { NO_PRIORITY, PRIORITIES, type Priority } from "@/lib/tasks/priority";

type NamedList = { id: string; name: string };

type TaskTags = {
  /** The text without what was found in it. */
  title: string;
  listId?: string;
  priority?: Priority;
};

/** What can be written after "!". */
const NAMES = PRIORITIES.filter(({ priority }) => priority !== NO_PRIORITY);

const PRIORITY = new RegExp(
  `(?<!\\S)!(${NAMES.map(({ id }) => id).join("|")})(?!\\S)`,
  "i",
);
const PRIORITY_START = /(?<!\S)!([a-z]*)$/i;

/** The priorities that the "!" at the end of a text could become. */
const suggestPriorities = (text: string) => {
  const start = PRIORITY_START.exec(text)?.[1].toLowerCase();
  return start === undefined
    ? []
    : NAMES.filter(({ id }) => id.startsWith(start) && id !== start);
};

/** Finds "!" and a priority in a new task, such as "Call Anna !high". */
function parsePriorityTag(
  text: string,
): Pick<TaskTags, "title" | "priority"> | null {
  const input = text.trim();
  const found = PRIORITY.exec(input);
  if (found) {
    const end = found.index + found[0].length;
    const title = `${input.slice(0, found.index).trim()} ${input.slice(end).trim()}`;
    const { priority } = NAMES.find(({ id }) => id === found[1].toLowerCase())!;
    // Without anything else, it is the title.
    return title.trim() ? { title: title.trim(), priority } : null;
  }
  // While it is being typed, it is the first one that fits.
  const [first] = suggestPriorities(input);
  const [typed, start] = PRIORITY_START.exec(input) ?? [""];
  const title = input.slice(0, -typed.length).trim();
  return first && title
    ? { title, priority: start ? first.priority : undefined }
    : null;
}

/**
 * Finds the list and the priority that were typed into a new task, such as
 * "Call Anna #Work !high". Returns null if there is neither.
 */
export function parseTaskTags(
  text: string,
  {
    lists,
    priorities = true,
  }: {
    lists: NamedList[];
    /** Whether "!" means something. */
    priorities?: boolean;
  },
): TaskTags | null {
  const priority = priorities ? parsePriorityTag(text) : null;
  const list = parseListTag(priority?.title ?? text, lists);
  return priority || list ? { ...priority, ...list! } : null;
}

export type Suggestion = {
  id: string;
  /** What is written into the text. */
  label: string;
  /** The text with it. */
  text: string;
};

/** What the "#" or "!" at the end of a text could become. */
export const suggestTags = (
  text: string,
  { lists, priorities = true }: { lists: NamedList[]; priorities?: boolean },
): Suggestion[] => [
  ...suggestLists(text, lists).map((list) => ({
    id: list.id,
    label: `#${list.name}`,
    text: completeList(text, list),
  })),
  ...(priorities ? suggestPriorities(text) : []).map(({ id }) => ({
    id,
    label: `!${id}`,
    text: text.replace(PRIORITY_START, `!${id} `),
  })),
];
