import { TaskItem, type TaskItemProps } from "@/components/task-item";

type TaskListProps = Omit<TaskItemProps, "task"> & {
  tasks: TaskItemProps["task"][];
};

export function TaskList({ tasks, ...props }: TaskListProps) {
  return (
    <ul className="-mx-2">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} {...props} />
      ))}
    </ul>
  );
}
