type SummarizedTask = {
  dueDate: string;
  completedAt: Date | null;
  deletedAt: Date | null;
};

/** Counts the tasks that are left and finds the next day with one of them. */
export function summarizeTasks(tasks: SummarizedTask[], today: string) {
  const kept = tasks.filter((task) => !task.deletedAt);
  const dates = kept
    .filter((task) => !task.completedAt)
    .map(({ dueDate }) => dueDate)
    .sort();
  return {
    total: kept.length,
    open: dates.length,
    overdue: dates.filter((date) => date < today).length,
    /** From today on. */
    next: dates.find((date) => date >= today),
  };
}
