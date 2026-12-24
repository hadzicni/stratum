import { moveTasksAction } from "@/app/actions";
import { useOfferUndo } from "@/components/undo";
import type { Task } from "@/db/schema";
import { formatDueDate, isTomorrow } from "@/lib/due-date";

/**
 * Returns a function that moves tasks to a date, or takes it away, and offers to
 * undo it.
 */
export function useMoveTasks(today: string) {
  const offerUndo = useOfferUndo();

  return async (tasks: Task[], date: string | null) => {
    const moved =
      tasks.length === 1 ? `"${tasks[0].title}"` : `${tasks.length} tasks`;
    const name =
      date === today
        ? "today"
        : date && isTomorrow(date, today)
          ? "tomorrow"
          : date && formatDueDate(date, today);
    await moveTasksAction(tasks.map(({ id }) => ({ id, dueDate: date })));
    offerUndo({
      message: name
        ? `Moved ${moved} to ${name}`
        : `Removed the date of ${moved}`,
      undo: () =>
        moveTasksAction(tasks.map(({ id, dueDate }) => ({ id, dueDate }))),
    });
  };
}
