import { TaskItem } from "@/components/task-item";
import type { Task } from "@/db/schema";

export function TaskList({ tasks, today }: { tasks: Task[]; today: string }) {
  return (
    <ul className="divide-y">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          id={task.id}
          title={task.title}
          dueDate={task.dueDate}
          completed={task.completedAt !== null}
          today={today}
        />
      ))}
    </ul>
  );
}
