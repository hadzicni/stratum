import { useState } from "react";
import {
  CalendarArrowUpIcon,
  CalendarOffIcon,
  SquareArrowOutUpRightIcon,
  Trash2Icon,
} from "lucide-react";

import {
  type Action,
  type ActionsProps,
  findActions,
} from "@/components/commands/command-actions";
import { CommandList } from "@/components/commands/command-list";
import { DayTag } from "@/components/shared/day-tag";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { TaskIcon } from "@/components/tasks/task-icon";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { useChangeTasks } from "@/hooks/use-change-tasks";
import { useServerChange } from "@/hooks/use-server-change";
import { formatDueDate } from "@/lib/dates/due-date";
import { addDays } from "@/lib/dates/week";
import { getColumn, type Column } from "@/lib/tasks/board";
import { PRIORITIES } from "@/lib/tasks/priority";
import type { TasksChange } from "@/lib/tasks/task-changes";
import type { FoundTask } from "@/lib/tasks/to-found-task";

/** Changes the status, date or priority of a task that was found. */
export function TaskActions({
  task,
  lists,
  projects,
  columns,
  today,
  open,
  onBack,
  onClose,
}: ActionsProps & {
  task: FoundTask;
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
}) {
  const [text, setText] = useState("");
  const changeTasks = useChangeTasks({ today, lists, projects, columns });
  const [, startChange] = useServerChange();
  const column = getColumn(task);

  function change(change: TasksChange) {
    onClose();
    startChange(() => changeTasks([task], change));
  }

  const toDateAction = (name: string, date: string): Action => ({
    id: `date-${name}`,
    name,
    icon: <CalendarArrowUpIcon />,
    tag: <DayTag date={date}>{formatDueDate(date, today)}</DayTag>,
    run: () => change({ dueDate: date }),
  });

  const dates = [
    { name: "Today", date: today },
    { name: "Tomorrow", date: addDays(today, 1) },
    { name: "Next week", date: addDays(today, 7) },
  ].filter(({ date }) => date !== task.dueDate);

  return (
    <CommandList
      label={`Actions for "${task.title}"`}
      placeholder="Status, date, priority or action"
      subject={{ icon: <TaskIcon task={task} />, title: task.title, onBack }}
      text={text}
      onText={setText}
      empty="Nothing fits. Try a status."
      sections={[
        {
          title: "Status",
          options: findActions(
            columns
              .filter(({ id }) => id !== column)
              .map(({ id, title }) => ({
                id,
                name: title,
                icon: (
                  <TaskIcon
                    task={{
                      dueDate: task.dueDate,
                      statusId: id === "todo" ? null : id,
                      completedAt: id === "done" ? new Date() : null,
                    }}
                  />
                ),
                run: () => change({ column: id }),
              })),
            text,
          ),
        },
        {
          title: "Move to",
          options: task.completedAt
            ? []
            : [
                ...findActions(
                  dates.map(({ name, date }) => toDateAction(name, date)),
                  text,
                ),
                ...(task.dueDate && !task.repeat
                  ? findActions(
                      [
                        {
                          id: "no-date",
                          name: "No date",
                          icon: <CalendarOffIcon />,
                          run: () => change({ dueDate: null }),
                        },
                      ],
                      text,
                    )
                  : []),
              ],
        },
        {
          title: "Priority",
          options: findActions(
            PRIORITIES.filter(({ priority }) => priority !== task.priority).map(
              ({ priority, id, label }) => ({
                id: `priority-${id}`,
                name: label,
                icon: <PriorityMark priority={priority} className="size-4" />,
                run: () => change({ priority }),
              }),
            ),
            text,
          ),
        },
        {
          title: "Task",
          options: findActions(
            [
              {
                id: "open",
                name: "Show the task",
                icon: <SquareArrowOutUpRightIcon />,
                run: open,
              },
              {
                id: "delete",
                name: "Delete",
                icon: <Trash2Icon />,
                run: () => change({ deleted: true }),
              },
            ],
            text,
          ),
        },
      ]}
      onClose={onClose}
    />
  );
}
