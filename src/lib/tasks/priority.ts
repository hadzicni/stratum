/** From 0 for none to 3 for high, so that it sorts as a number. */
export type Priority = 0 | 1 | 2 | 3;

export const NO_PRIORITY = 0;

/** In the order in which they are offered. */
export const PRIORITIES = [
  { priority: 3, id: "high", label: "High priority", short: "High" },
  { priority: 2, id: "medium", label: "Medium priority", short: "Medium" },
  { priority: 1, id: "low", label: "Low priority", short: "Low" },
  { priority: 0, id: "none", label: "No priority", short: "None" },
] as const satisfies {
  priority: Priority;
  id: string;
  label: string;
  /** Next to the word "Priority". */
  short: string;
}[];

/** How a priority is written in an address, in an export and after "!". */
export type PriorityId = (typeof PRIORITIES)[number]["id"];

export const isPriority = (value: unknown): value is Priority =>
  PRIORITIES.some(({ priority }) => priority === value);

const find = (value: Priority) =>
  PRIORITIES.find(({ priority }) => priority === value)!;

export const getPriorityLabel = (value: Priority) => find(value).label;
export const getPriorityId = (value: Priority): PriorityId => find(value).id;

/** The priority with an ID, or none for anything else. */
export const readPriorityId = (id: unknown): Priority =>
  PRIORITIES.find((priority) => priority.id === id)?.priority ?? NO_PRIORITY;
