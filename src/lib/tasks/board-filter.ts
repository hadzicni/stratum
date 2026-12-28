import type { Task } from "@/db/schema";
import type { Dependencies } from "@/db/tasks/dependencies";
import { getWeek, type FirstDay } from "@/lib/dates/week";
import { getPriorityId, PRIORITIES, type Priority } from "@/lib/tasks/priority";

const DUE = ["today", "overdue", "week", "none"] as const;
const STATES = ["waiting"] as const;

/** `week` is the current one, and `none` stands for no date. */
export type Due = (typeof DUE)[number];
export type State = (typeof STATES)[number];

/** Stands for the tasks without a list, or without a project. */
export const NONE = "none";

/** What the board shows. An empty part leaves nothing out. */
export type BoardFilter = {
  due: Due[];
  /** What else is true of a task. */
  is: State[];
  /** IDs of lists, or `NONE`. */
  lists: string[];
  /** IDs of projects, or `NONE`. */
  projects: string[];
  priorities: Priority[];
};

export const NO_FILTER: BoardFilter = {
  due: [],
  is: [],
  lists: [],
  projects: [],
  priorities: [],
};

type Item = { id: string };

/** Reads the filter from the address, without what no longer exists. */
export function parseFilter(
  params: Pick<URLSearchParams, "get">,
  { lists = [], projects = [] }: { lists?: Item[]; projects?: Item[] } = {},
): BoardFilter {
  const read = (name: string) => params.get(name)?.split(",") ?? [];
  const due = read("due");
  const is = read("is");
  const readIds = (name: string, items: Item[]) => {
    const ids = read(name);
    return [...items.map(({ id }) => id), NONE].filter((id) =>
      ids.includes(id),
    );
  };
  const priorityIds = read("priority");
  return {
    due: DUE.filter((value) => due.includes(value)),
    is: STATES.filter((value) => is.includes(value)),
    lists: readIds("list", lists),
    projects: readIds("project", projects),
    priorities: PRIORITIES.filter(({ id }) => priorityIds.includes(id)).map(
      ({ priority }) => priority,
    ),
  };
}

/** The part of the address that holds a filter, or nothing without one. */
export function toFilterQuery({
  due,
  is,
  lists,
  projects,
  priorities,
}: BoardFilter): string {
  const parts = [
    due.length > 0 && `due=${due.join(",")}`,
    is.length > 0 && `is=${is.join(",")}`,
    priorities.length > 0 &&
      `priority=${priorities.map(getPriorityId).join(",")}`,
    lists.length > 0 && `list=${lists.join(",")}`,
    projects.length > 0 && `project=${projects.join(",")}`,
  ].filter(Boolean);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

export const isFiltering = (filter: BoardFilter) =>
  Object.values(filter).some((values) => values.length > 0);

/** Adds a value, or takes it out if it is there. */
export const toggle = <T>(values: T[], value: T): T[] =>
  values.includes(value)
    ? values.filter((other) => other !== value)
    : [...values, value];

/** A task that is done is no longer due. */
export function matchesFilter(
  {
    dueDate,
    listId,
    projectId,
    priority,
    completedAt,
    waitsFor,
  }: Pick<
    Task,
    "dueDate" | "listId" | "projectId" | "priority" | "completedAt"
  > &
    Pick<Dependencies, "waitsFor">,
  { due, is, lists, projects, priorities }: BoardFilter,
  today: string,
  firstDay: FirstDay,
): boolean {
  if (lists.length > 0 && !lists.includes(listId ?? NONE)) {
    return false;
  }
  if (projects.length > 0 && !projects.includes(projectId ?? NONE)) {
    return false;
  }
  if (priorities.length > 0 && !priorities.includes(priority)) {
    return false;
  }
  if (
    is.includes("waiting") &&
    (completedAt || waitsFor.every(({ done }) => done))
  ) {
    return false;
  }
  if (due.length === 0) {
    return true;
  }
  if (completedAt || dueDate === null) {
    return !completedAt && due.includes("none");
  }
  return (
    (due.includes("today") && dueDate === today) ||
    (due.includes("overdue") && dueDate < today) ||
    (due.includes("week") && getWeek(today, firstDay).includes(dueDate))
  );
}
