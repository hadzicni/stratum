import { CircleCheckIcon, CircleDotIcon, CircleIcon } from "lucide-react";

import type { Task } from "@/db/schema";
import { getColumn } from "@/lib/board";
import { getWeekday } from "@/lib/week";

const ICONS = {
  todo: CircleIcon,
  doing: CircleDotIcon,
  done: CircleCheckIcon,
};

/** The status of a task in the color of its date, where it cannot be changed. */
export function TaskIcon({
  task,
}: {
  task: Pick<Task, "dueDate" | "doing" | "completedAt">;
}) {
  const Icon = ICONS[getColumn(task)];
  return (
    <Icon
      data-weekday={task.dueDate && getWeekday(task.dueDate)}
      className="text-day!"
    />
  );
}
