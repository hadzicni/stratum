type SummarizedTask = {
  dueDate: string | null;
  completedAt: Date | null;
  deletedAt: Date | null;
};

/** Counts the tasks that are left and finds the next day with one of them. */
export function summarizeTasks(tasks: SummarizedTask[], today: string) {
  const kept = tasks.filter((task) => !task.deletedAt);
  const open = kept.filter((task) => !task.completedAt);
  const dates = open
    .map(({ dueDate }) => dueDate)
    .filter((date) => date !== null)
    .sort();
  return {
    total: kept.length,
    open: open.length,
    overdue: dates.filter((date) => date < today).length,
    /** From today on. */
    next: dates.find((date) => date >= today),
  };
}
