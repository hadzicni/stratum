import { deleteTaskAction, restoreTaskAction } from "@/actions/tasks";
import { useOfferUndo } from "@/components/shared/undo";
import type { Task } from "@/db/schema";

/** Returns a function that deletes a task, and offers to undo it. */
export function useDeleteTask() {
  const offerUndo = useOfferUndo();

  return async ({ id, title }: Pick<Task, "id" | "title">) => {
    offerUndo(null);
    await deleteTaskAction(id);
    offerUndo({
      message: `Deleted "${title}"`,
      undo: () => restoreTaskAction(id),
    });
  };
}
