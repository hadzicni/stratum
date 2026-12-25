import { changeTasksAction, restoreTasksAction } from "@/app/actions";
import { useOfferUndo } from "@/components/undo";
import type { ProjectSummary } from "@/db/projects";
import type { List, Task } from "@/db/schema";
import type { Column } from "@/lib/board";
import { describeChange, type TasksChange } from "@/lib/task-changes";

/** Returns a function that changes several tasks at once and offers to undo it. */
export function useChangeTasks({
  today,
  lists,
  projects,
  columns,
}: {
  today: string;
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
}) {
  const offerUndo = useOfferUndo();

  return async (tasks: Pick<Task, "id" | "title">[], change: TasksChange) => {
    offerUndo(null);
    const before = await changeTasksAction(
      tasks.map(({ id }) => id),
      change,
    );
    const titles = before.map(
      ({ id }) => tasks.find((task) => task.id === id)!.title,
    );
    offerUndo({
      message: describeChange(titles, change, {
        today,
        lists,
        projects,
        columns,
      }),
      undo: before.length > 0 ? () => restoreTasksAction(before) : undefined,
    });
  };
}
