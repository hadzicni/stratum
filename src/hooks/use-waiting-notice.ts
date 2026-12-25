import { setTaskCompletedAction } from "@/actions/tasks";
import { useOfferUndo } from "@/components/shared/undo";
import type { Task } from "@/db/schema";
import { describeWaiting } from "@/lib/tasks/waiting";

/**
 * Returns a function that tells the user when a task got done although it still waits for
 * others. It takes the titles of those, which the server returns.
 */
export function useWaitingNotice() {
  const offerUndo = useOfferUndo();

  return ({ id, title }: Pick<Task, "id" | "title">, blockers: string[]) => {
    if (blockers.length > 0) {
      offerUndo({
        message: `Completed "${title}", which ${describeWaiting(blockers)}`,
        undo: async () => {
          await setTaskCompletedAction(id, false);
        },
      });
    }
  };
}
