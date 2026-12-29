import { memo, type PointerEvent } from "react";

import { TaskItem, type TaskItemProps } from "@/components/tasks/task-item";
import type { Task } from "@/db/schema";
import type { BoardTask } from "@/db/tasks/task-queries";
import type { ColumnId } from "@/lib/tasks/board";
import type { TasksChange } from "@/lib/tasks/task-changes";

/** What can be done with a card. They never change, see `useSteadyActions()`. */
export type CardActions = {
  onPointerDown: (event: PointerEvent<HTMLElement>, task: Task) => void;
  onSelect: (id: string, range?: boolean) => void;
  onColumn: (id: string, column: ColumnId) => void;
  onStep: (id: string, direction: "up" | "down") => void;
  onChange: (task: BoardTask, change: TasksChange) => void;
  onRemove: (id: string) => void;
};

/**
 * A task on the board. It only renders again when something about it changes, not
 * whenever another card is dragged past it.
 */
export const BoardCard = memo(function BoardCard({
  task,
  canGoUp,
  canGoDown,
  selected,
  actions,
  ...props
}: Pick<
  TaskItemProps,
  | "lists"
  | "projects"
  | "columns"
  | "today"
  | "hideList"
  | "hideProject"
  | "dragged"
> & {
  task: BoardTask;
  canGoUp: boolean;
  canGoDown: boolean;
  /** Missing while no card is selected. */
  selected?: boolean;
  actions: CardActions;
}) {
  const { id } = task;
  return (
    <TaskItem
      {...props}
      task={task}
      onPointerDown={selected === undefined ? actions.onPointerDown : undefined}
      onMove={(_, dueDate) => actions.onChange(task, { dueDate })}
      onRemove={() => actions.onRemove(id)}
      board={{
        selected,
        onSelect: (range) => actions.onSelect(id, range),
        onColumn: (column) => actions.onColumn(id, column),
        onPriority: (priority) => actions.onChange(task, { priority }),
        onUp: canGoUp ? () => actions.onStep(id, "up") : undefined,
        onDown: canGoDown ? () => actions.onStep(id, "down") : undefined,
      }}
    />
  );
});
