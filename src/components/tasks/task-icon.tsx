import { CircleCheckIcon, CircleDotIcon, CircleIcon } from "lucide-react";

import type { Task } from "@/db/schema";
import { getWeekday } from "@/lib/dates/week";
import { getColumn, isInProgress } from "@/lib/tasks/board";

/** The status of a task in the color of its date, where it cannot be changed. */
export function TaskIcon({
  task,
}: {
  task: Pick<Task, "dueDate" | "statusId" | "completedAt">;
}) {
  const Icon = task.completedAt
    ? CircleCheckIcon
    : isInProgress(getColumn(task))
      ? CircleDotIcon
      : CircleIcon;
  return (
    <Icon
      data-weekday={task.dueDate && getWeekday(task.dueDate)}
      className="text-day!"
    />
  );
}
