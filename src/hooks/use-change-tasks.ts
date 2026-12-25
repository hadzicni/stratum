import { changeTasksAction, restoreTasksAction } from "@/actions/tasks";
import { useOfferUndo } from "@/components/shared/undo";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List, Task } from "@/db/schema";
import type { Column } from "@/lib/tasks/board";
import { describeChange, type TasksChange } from "@/lib/tasks/task-changes";
import { describeStillWaiting } from "@/lib/tasks/waiting";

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
    const { before, waitingIds } = await changeTasksAction(
      tasks.map(({ id }) => id),
      change,
    );
    const titles = before.map(
      ({ id }) => tasks.find((task) => task.id === id)!.title,
    );
    offerUndo({
      message: [
        describeChange(titles, change, { today, lists, projects, columns }),
        describeStillWaiting(waitingIds.length, titles.length),
      ]
        .filter(Boolean)
        .join(". "),
      undo: before.length > 0 ? () => restoreTasksAction(before) : undefined,
    });
  };
}
