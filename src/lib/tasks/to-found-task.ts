import type { ListedTask } from "@/db/tasks/task-queries";

export type FoundTask = Pick<
  ListedTask,
  | "id"
  | "title"
  | "dueDate"
  | "dueTime"
  | "priority"
  | "repeat"
  | "statusId"
  | "completedAt"
  | "page"
>;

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
