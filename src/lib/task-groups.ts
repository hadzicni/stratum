type GroupableTask = { dueDate: string; completedAt: Date | null };

export type TaskGroup<T> = {
  id: "overdue" | "today" | "later" | "done";
  title: string;
  tasks: T[];
};

/** Groups tasks by urgency and leaves out empty groups. */
export function groupTasks<T extends GroupableTask>(
  tasks: T[],
  today: string,
): TaskGroup<T>[] {
  const groups: TaskGroup<T>[] = [
    { id: "overdue", title: "Overdue", tasks: [] },
    { id: "today", title: "Today", tasks: [] },
    { id: "later", title: "Later", tasks: [] },
    { id: "done", title: "Done today", tasks: [] },
  ];
  const [overdue, dueToday, later, done] = groups;
  for (const task of tasks) {
    const group = task.completedAt
      ? done
      : task.dueDate < today
        ? overdue
        : task.dueDate === today
          ? dueToday
          : later;
    group.tasks.push(task);
  }
  return groups.filter((group) => group.tasks.length > 0);
}
