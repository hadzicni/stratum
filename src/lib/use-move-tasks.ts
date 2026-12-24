import { moveTasksAction } from "@/app/actions";
import { useOfferUndo } from "@/components/undo";
import type { Task } from "@/db/schema";
import { formatDueDate, isTomorrow } from "@/lib/due-date";

/** Returns a function that moves tasks to a date and offers to undo it. */
export function useMoveTasks(today: string) {
  const offerUndo = useOfferUndo();

  return async (tasks: Task[], date: string) => {
    const name =
      date === today
        ? "today"
        : isTomorrow(date, today)
          ? "tomorrow"
          : formatDueDate(date, today);
    await moveTasksAction(tasks.map(({ id }) => ({ id, dueDate: date })));
    offerUndo({
      message: `Moved ${tasks.length === 1 ? `"${tasks[0].title}"` : `${tasks.length} tasks`} to ${name}`,
      undo: () =>
        moveTasksAction(tasks.map(({ id, dueDate }) => ({ id, dueDate }))),
    });
  };
}
