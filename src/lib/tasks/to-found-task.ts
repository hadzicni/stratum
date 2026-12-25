import type { FoundTask } from "@/app/api/search/route";
import type { ListedTask } from "@/db/tasks";

/** Keeps what a link to a task or a result of the search shows. */
export const toFoundTask = ({
  id,
  title,
  dueDate,
  dueTime,
  priority,
  repeat,
  statusId,
  completedAt,
  page,
}: ListedTask): FoundTask => ({
  id,
  title,
  dueDate,
  dueTime,
  priority,
  repeat,
  statusId,
  completedAt,
  page,
});
