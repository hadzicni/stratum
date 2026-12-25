import { useEffect, useSyncExternalStore, type RefObject } from "react";

import { getDayHref } from "@/lib/dates/week";

const SHOWN_FOR_MS = 2_000;
// The view may load slowly, or no longer show the task at all.
const FORGOTTEN_AFTER_MS = 10_000;

let foundId: string | undefined;
let forget: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** Points out a task in the view that opens next. */
export function setFoundTask(id: string | undefined): void {
  foundId = id;
  clearTimeout(forget);
  if (id) {
    forget = setTimeout(() => setFoundTask(undefined), FORGOTTEN_AFTER_MS);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The task that was just searched for. */
export const useFoundTaskId = () =>
  useSyncExternalStore(
    subscribe,
    () => foundId,
    () => undefined,
  );

/** Whether the task was just searched for. If so, it scrolls into view. */
export function useIsFoundTask(
  id: string,
  row: RefObject<HTMLElement | null>,
): boolean {
  const found = useSyncExternalStore(
    subscribe,
    () => foundId === id,
    () => false,
  );

  useEffect(() => {
    if (found) {
      row.current?.scrollIntoView({ block: "center" });
      const timer = setTimeout(() => setFoundTask(undefined), SHOWN_FOR_MS);
      return () => clearTimeout(timer);
    }
  }, [found, row]);

  return found;
}

/** The view that shows a task: its page, the day it is due, or the board. */
export function getTaskHref(
  task: {
    dueDate: string | null;
    completedAt: unknown;
    page: { id: string } | null;
  },
  today: string,
) {
  if (task.page) {
    return `/pages/${task.page.id}` as const;
  }
  if (task.completedAt) {
    return "/completed";
  }
  return task.dueDate ? getDayHref(task.dueDate, today) : "/board";
}
