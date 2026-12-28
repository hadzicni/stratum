import type { Task } from "@/db/schema";
import type { TaskInput } from "@/lib/tasks/task-input";

/** What the form of a task changes. What it waits for is saved next to it. */
export type TaskFields = Required<Omit<TaskInput, "waitsFor">>;

const NAMES: Record<keyof TaskFields, string> = {
  title: "title",
  notes: "notes",
  steps: "steps",
  files: "files",
  dueDate: "date",
  dueTime: "time",
  repeat: "repetition",
  priority: "priority",
  listId: "list",
  projectId: "project",
};

const FIELDS = Object.keys(NAMES) as (keyof TaskFields)[];

export const getTaskFields = (task: Task): TaskFields => ({
  title: task.title,
  notes: task.notes,
  steps: task.steps,
  files: task.files,
  dueDate: task.dueDate,
  dueTime: task.dueTime,
  repeat: task.repeat,
  priority: task.priority,
  listId: task.listId,
  projectId: task.projectId,
});

// PostgreSQL has an order of its own for what is in an object.
const toText = (value: unknown) =>
  JSON.stringify(value, (_key, part: unknown) =>
    part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : part,
  );

const isSame = (a: unknown, b: unknown) => toText(a) === toText(b);

/** Only what differs from how it was before. */
export function getChanges(
  before: Omit<TaskInput, "waitsFor">,
  now: Omit<TaskInput, "waitsFor">,
): Partial<TaskFields> {
  return Object.fromEntries(
    FIELDS.filter((field) => !isSame(before[field], now[field])).map(
      (field) => [field, now[field]],
    ),
  );
}

/**
 * The names of what is about to change, but is not as it was `before` anymore, because it
 * was changed somewhere else in the meantime.
 */
export function findConflicts(
  current: TaskFields,
  changes: Partial<Record<keyof TaskFields, unknown>>,
  before: Partial<Record<keyof TaskFields, unknown>>,
): string[] {
  return FIELDS.filter(
    (field) =>
      field in changes &&
      field in before &&
      !isSame(current[field], before[field]) &&
      !isSame(current[field], changes[field]),
  ).map((field) => NAMES[field]);
}

export const describeConflict = (names: string[]): string =>
  `Changed somewhere else in the meantime: ${new Intl.ListFormat("en").format(names)}. Save again to replace that with yours, or cancel to keep it.`;
