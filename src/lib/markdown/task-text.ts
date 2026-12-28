import { describeRepeat, type Repeat } from "@/lib/dates/repeat";
import type { TaskText } from "@/lib/markdown/to-markdown";
import { getPriorityLabel, type Priority } from "@/lib/tasks/priority";

/** What the text of a task is made of. */
type DescribedTask = Pick<TaskText, "title" | "notes" | "files" | "steps"> & {
  dueDate: string | null;
  dueTime?: string | null;
  priority: Priority;
  repeat: Repeat | null;
  completedAt: unknown;
  waitsFor: { title: string; done: boolean }[];
};

const describeBlockers = ({ waitsFor }: DescribedTask) => {
  const open = waitsFor.filter(({ done }) => !done);
  return (
    open.length > 0 &&
    `waits for ${open.map(({ title }) => `"${title}"`).join(", ")}`
  );
};

/** Puts a task into words. The names say where else it belongs. */
export const toTaskText = (
  task: DescribedTask,
  ...names: (string | false | undefined)[]
): TaskText => ({
  title: task.title,
  notes: task.notes,
  files: task.files,
  steps: task.steps,
  done: task.completedAt !== null,
  details: [
    [task.dueDate, task.dueTime].filter(Boolean).join(" "),
    task.priority > 0 && getPriorityLabel(task.priority).toLowerCase(),
    task.repeat && describeRepeat(task.repeat),
    ...names,
    task.completedAt === null && describeBlockers(task),
  ].filter((detail) => !!detail) as string[],
});

/** The first line of a task, by which an import finds it in a page again. */
export const toTaskLine = ({
  title,
  details,
}: Pick<TaskText, "title" | "details">) =>
  details.length > 0 ? `${title} (${details.join(", ")})` : title;
