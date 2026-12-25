import type { Task } from "@/db/schema";
import { getPriorityId, PRIORITIES, type Priority } from "@/lib/priority";

const DUE = ["today", "overdue"] as const;

export type Due = (typeof DUE)[number];

/** Stands for the tasks without a list. */
export const NO_LIST = "none";

/** What the board shows. An empty part leaves nothing out. */
export type BoardFilter = {
  due: Due[];
  /** IDs of lists, or `NO_LIST`. */
  lists: string[];
  priorities: Priority[];
};

export const NO_FILTER: BoardFilter = { due: [], lists: [], priorities: [] };

/** Reads the filter from the address, without lists that no longer exist. */
export function parseFilter(
  params: Pick<URLSearchParams, "get">,
  lists: { id: string }[],
): BoardFilter {
  const read = (name: string) => params.get(name)?.split(",") ?? [];
  const due = read("due");
  const listIds = read("list");
  const priorityIds = read("priority");
  return {
    due: DUE.filter((value) => due.includes(value)),
    lists: [...lists.map(({ id }) => id), NO_LIST].filter((id) =>
      listIds.includes(id),
    ),
    priorities: PRIORITIES.filter(({ id }) => priorityIds.includes(id)).map(
      ({ priority }) => priority,
    ),
  };
}

/** The part of the address that holds a filter, or nothing without one. */
export function toFilterQuery({ due, lists, priorities }: BoardFilter): string {
  const parts = [
    due.length > 0 && `due=${due.join(",")}`,
    priorities.length > 0 &&
      `priority=${priorities.map(getPriorityId).join(",")}`,
    lists.length > 0 && `list=${lists.join(",")}`,
  ].filter(Boolean);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

export const isFiltering = ({ due, lists, priorities }: BoardFilter) =>
  due.length + lists.length + priorities.length > 0;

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
    priority,
    completedAt,
  }: Pick<Task, "dueDate" | "listId" | "priority" | "completedAt">,
  { due, lists, priorities }: BoardFilter,
  today: string,
): boolean {
  if (lists.length > 0 && !lists.includes(listId ?? NO_LIST)) {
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
