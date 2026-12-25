import { NO_FILTER, toFilterQuery } from "@/lib/tasks/board-filter";

/** How many completed tasks are listed at first, and how many more each time. */
export const COMPLETED_STEP = 100;

/** Reads from the address how many tasks to list, always a multiple of the step. */
export function parseShown(value: string | string[] | undefined): number {
  const steps = Math.ceil(Number(value) / COMPLETED_STEP);
  return Number.isSafeInteger(steps) && steps > 0
    ? Math.min(steps, 100) * COMPLETED_STEP
    : COMPLETED_STEP;
}

/** The address of the completed tasks of some lists, or of all without any. */
export function getCompletedHref(
  listIds: string[],
  shown = COMPLETED_STEP,
): string {
  const query = toFilterQuery({ ...NO_FILTER, lists: listIds });
  return shown === COMPLETED_STEP
    ? `/completed${query}`
    : `/completed${query}${query ? "&" : "?"}show=${shown}`;
}
