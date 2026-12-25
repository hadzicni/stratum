import type { Task } from "@/db/schema";
import { useChangeTasks } from "@/hooks/use-change-tasks";

/**
 * Returns a function that moves tasks to a date, or takes it away, and offers to
 * undo it.
 */
export function useMoveTasks(today: string) {
  const changeTasks = useChangeTasks({
    today,
    lists: [],
    projects: [],
    columns: [],
  });
  return (tasks: Task[], date: string | null) =>
    changeTasks(tasks, { dueDate: date });
}
