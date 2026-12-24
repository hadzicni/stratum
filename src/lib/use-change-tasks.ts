import { changeTasksAction, restoreTasksAction } from "@/app/actions";
import { useOfferUndo } from "@/components/undo";
import type { List, Task } from "@/db/schema";
import { describeChange, type TasksChange } from "@/lib/task-changes";

/** Returns a function that changes several tasks at once and offers to undo it. */
export function useChangeTasks({
  today,
  lists,
}: {
  today: string;
  lists: List[];
}) {
  const offerUndo = useOfferUndo();

  return async (tasks: Pick<Task, "id" | "title">[], change: TasksChange) => {
    const before = await changeTasksAction(
      tasks.map(({ id }) => id),
      change,
    );
    const titles = before.map(
      ({ id }) => tasks.find((task) => task.id === id)!.title,
    );
    offerUndo({
      message: describeChange(titles, change, { today, lists }),
      undo: before.length > 0 ? () => restoreTasksAction(before) : undefined,
    });
  };
}
