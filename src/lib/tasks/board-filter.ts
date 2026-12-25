import type { Task } from "@/db/schema";
import { getPriorityId, PRIORITIES, type Priority } from "@/lib/tasks/priority";

const DUE = ["today", "overdue"] as const;

export type Due = (typeof DUE)[number];

/** Stands for the tasks without a list, or without a project. */
export const NONE = "none";

/** What the board shows. An empty part leaves nothing out. */
export type BoardFilter = {
  due: Due[];
  /** IDs of lists, or `NONE`. */
  lists: string[];
  /** IDs of projects, or `NONE`. */
  projects: string[];
  priorities: Priority[];
};

export const NO_FILTER: BoardFilter = {
  due: [],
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
  const readIds = (name: string, items: Item[]) => {
    const ids = read(name);
    return [...items.map(({ id }) => id), NONE].filter((id) =>
      ids.includes(id),
    );
  };
  const priorityIds = read("priority");
  return {
    due: DUE.filter((value) => due.includes(value)),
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
  lists,
  projects,
  priorities,
}: BoardFilter): string {
  const parts = [
    due.length > 0 && `due=${due.join(",")}`,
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
  }: Pick<
    Task,
    "dueDate" | "listId" | "projectId" | "priority" | "completedAt"
  >,
  { due, lists, projects, priorities }: BoardFilter,
  today: string,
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
  if (due.length === 0) {
    return true;
  }
  return (
    !completedAt &&
    dueDate !== null &&
    ((due.includes("today") && dueDate === today) ||
      (due.includes("overdue") && dueDate < today))
  );
}
