import { TaskGroup } from "@/components/task-group";
import { TaskList } from "@/components/task-list";
import type { List, Task } from "@/db/schema";
import { groupTasks } from "@/lib/task-groups";

/** Shows tasks in groups from overdue to done. */
export function GroupedTasks({
  tasks,
  lists,
  today,
  hideList,
}: {
  tasks: Task[];
  lists: List[];
  today: string;
  hideList?: boolean;
}) {
  return (
    <div className="space-y-8">
      {groupTasks(tasks, today).map(({ id, title, tasks }) => (
        <TaskGroup
          key={id}
          title={title}
          count={tasks.length}
          overdue={id === "overdue"}
        >
          <TaskList
            tasks={tasks}
            lists={lists}
            today={today}
            hideList={hideList}
            hideDueDate={id !== "later"}
          />
        </TaskGroup>
      ))}
    </div>
  );
}
