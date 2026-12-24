import type { Task } from "@/db/schema";

const DUE = ["today", "overdue"] as const;

export type Due = (typeof DUE)[number];

/** Stands for the tasks without a list. */
export const NO_LIST = "none";

/** What the board shows. An empty part leaves nothing out. */
export type BoardFilter = {
  due: Due[];
  /** IDs of lists, or `NO_LIST`. */
  lists: string[];
};

/** Reads the filter from the address, without lists that no longer exist. */
export function parseFilter(
  params: Pick<URLSearchParams, "get">,
  lists: { id: string }[],
): BoardFilter {
  const read = (name: string) => params.get(name)?.split(",") ?? [];
  const due = read("due");
  const listIds = read("list");
  return {
    due: DUE.filter((value) => due.includes(value)),
    lists: [...lists.map(({ id }) => id), NO_LIST].filter((id) =>
      listIds.includes(id),
    ),
  };
}

/** The part of the address that holds a filter, or nothing without one. */
export function toFilterQuery({ due, lists }: BoardFilter): string {
  const parts = [
    due.length > 0 && `due=${due.join(",")}`,
    lists.length > 0 && `list=${lists.join(",")}`,
  ].filter(Boolean);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

export const isFiltering = ({ due, lists }: BoardFilter) =>
  due.length + lists.length > 0;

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
    completedAt,
  }: Pick<Task, "dueDate" | "listId" | "completedAt">,
  { due, lists }: BoardFilter,
  today: string,
): boolean {
  if (lists.length > 0 && !lists.includes(listId ?? NO_LIST)) {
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
