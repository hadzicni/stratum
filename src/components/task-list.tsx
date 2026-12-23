import { TaskItem, type TaskItemProps } from "@/components/task-item";
import type { Task } from "@/db/schema";

type TaskListProps = Omit<TaskItemProps, "task"> & { tasks: Task[] };

export function TaskList({ tasks, ...props }: TaskListProps) {
  return (
    <ul className="divide-y">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} {...props} />
      ))}
    </ul>
  );
}
