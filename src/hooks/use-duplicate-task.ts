import { deleteTaskAction, duplicateTaskAction } from "@/actions/tasks";
import { useOfferUndo } from "@/components/shared/undo";
import type { Task } from "@/db/schema";

/** Returns a function that adds a copy of a task, and offers to undo it. */
export function useDuplicateTask() {
  const offerUndo = useOfferUndo();

  return async ({ id, title }: Pick<Task, "id" | "title">) => {
    offerUndo(null);
    const copyId = await duplicateTaskAction(id);
    if (copyId) {
      offerUndo({
        message: `Duplicated "${title}"`,
        undo: () => deleteTaskAction(copyId),
      });
    }
  };
}
