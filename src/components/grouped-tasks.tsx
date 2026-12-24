import { TaskLayer } from "@/components/task-layer";
import { TaskList } from "@/components/task-list";
import type { List, Task } from "@/db/schema";
import { groupTasks } from "@/lib/task-groups";

/** Shows tasks in layers from overdue to done. */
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
    <div>
      {groupTasks(tasks, today).map(({ id, title, tasks }, index) => (
        <TaskLayer
          key={id}
          title={title}
          depth={index}
          overdue={id === "overdue"}
        >
          <TaskList
            tasks={tasks}
            lists={lists}
            today={today}
            hideList={hideList}
            hideDueDate={id !== "later"}
          />
        </TaskLayer>
      ))}
    </div>
  );
}
