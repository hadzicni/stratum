import { moveTasksAction } from "@/app/actions";
import { useOfferUndo } from "@/components/undo";
import type { Task } from "@/db/schema";
import { describeChange } from "@/lib/task-changes";

/**
 * Returns a function that moves tasks to a date, or takes it away, and offers to
 * undo it.
 */
export function useMoveTasks(today: string) {
  const offerUndo = useOfferUndo();

  return async (tasks: Task[], date: string | null) => {
    await moveTasksAction(tasks.map(({ id }) => ({ id, dueDate: date })));
    offerUndo({
      message: describeChange(
        tasks.map(({ title }) => title),
        { dueDate: date },
        { today, lists: [] },
      ),
      undo: () =>
        moveTasksAction(tasks.map(({ id, dueDate }) => ({ id, dueDate }))),
    });
  };
}
