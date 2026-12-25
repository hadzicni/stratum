import { TaskItem, type TaskItemProps } from "@/components/tasks/task-item";

type TaskListProps = Omit<TaskItemProps, "task" | "dragged"> & {
  tasks: TaskItemProps["task"][];
  draggedId?: string;
};

export function TaskList({ tasks, draggedId, ...props }: TaskListProps) {
  return (
    <ul className="-mx-2">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          dragged={task.id === draggedId}
          {...props}
        />
      ))}
    </ul>
  );
}
