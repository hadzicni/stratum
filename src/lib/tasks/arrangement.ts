import type { Task } from "@/db/schema";
import { addDays, getWeek, type FirstDay } from "@/lib/dates/week";
import { PRIORITIES } from "@/lib/tasks/priority";

/** What the cards of a column can be sorted and grouped by. */
export const ARRANGE_BY = [
  "none",
  "date",
  "priority",
  "list",
  "project",
] as const;
export type ArrangeBy = (typeof ARRANGE_BY)[number];

/** Without any of it, the cards are in the order that the user gave them. */
export type Arrangement = { sort: ArrangeBy; group: ArrangeBy };

export const NOT_ARRANGED: Arrangement = { sort: "none", group: "none" };

export const isArranged = ({ sort, group }: Arrangement) =>
  sort !== "none" || group !== "none";

/** Leaves out what is the same for all tasks, such as the list on its own board. */
export function limitArrangement(
  { sort, group }: Arrangement,
  same: ArrangeBy[],
): Arrangement {
  const keep = (by: ArrangeBy) => (same.includes(by) ? "none" : by);
  return { sort: keep(sort), group: keep(group) };
}

type ArrangedTask = Pick<
  Task,
  "dueDate" | "dueTime" | "priority" | "listId" | "projectId"
>;

type Context = {
  /** In the order of the user. */
  lists: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  today: string;
  firstDay: FirstDay;
};

export type TaskGroup<T> = {
  id: string;
  /** Missing without groups. */
  title?: string;
  tasks: T[];
};

/** In this order. Each has the tasks that none before it has. */
function getDateGroups(today: string, firstDay: FirstDay) {
  const lastDay = getWeek(today, firstDay)[6];
  return [
    { id: "overdue", title: "Overdue", last: addDays(today, -1) },
    { id: "today", title: "Today", last: today },
    { id: "tomorrow", title: "Tomorrow", last: addDays(today, 1) },
    { id: "week", title: "This week", last: lastDay },
    { id: "next-week", title: "Next week", last: addDays(lastDay, 7) },
    { id: "later", title: "Later", last: "9999-12-31" },
  ];
}

/** All groups that there can be, from top to bottom, and how to find the one of a task. */
function getGroups(
  by: Exclude<ArrangeBy, "none">,
  { lists, projects, today, firstDay }: Context,
): {
  groups: { id: string; title: string }[];
  find: (task: ArrangedTask) => string;
} {
  if (by === "date") {
    const groups = getDateGroups(today, firstDay);
    return {
      groups: [...groups, { id: "none", title: "No date" }],
      find: ({ dueDate }) =>
        dueDate === null
          ? "none"
          : groups.find(({ last }) => dueDate <= last)!.id,
    };
  }
  if (by === "priority") {
    return {
      groups: PRIORITIES.map(({ id, label }) => ({ id, title: label })),
      find: (task) =>
        PRIORITIES.find(({ priority }) => priority === task.priority)!.id,
    };
  }
  const items = by === "list" ? lists : projects;
  const ids = new Set(items.map(({ id }) => id));
  return {
    groups: [
      ...items.map(({ id, name }) => ({ id, title: name })),
      { id: "none", title: by === "list" ? "No list" : "No project" },
    ],
    find: ({ listId, projectId }) => {
      const id = by === "list" ? listId : projectId;
      return id && ids.has(id) ? id : "none";
    },
  };
}

/** Sorts tasks. Those that are equal stay in the order that the user gave them. */
function sortTasks<T extends ArrangedTask>(
  tasks: T[],
  by: ArrangeBy,
  context: Context,
): T[] {
  if (by === "none") {
    return tasks;
  }
  if (by === "date") {
    // After all others.
    const toKey = ({ dueDate, dueTime }: T) =>
      `${dueDate ?? "9999-99-99"} ${dueTime ?? "24:00"}`;
    return tasks.toSorted((a, b) => toKey(a).localeCompare(toKey(b)));
  }
  const { groups, find } = getGroups(by, context);
  const places = new Map(groups.map(({ id }, index) => [id, index]));
  return tasks.toSorted((a, b) => places.get(find(a))! - places.get(find(b))!);
}

/** Puts the tasks of a column into order. Without groups, there is only one of them. */
export function arrangeTasks<T extends ArrangedTask>(
  tasks: T[],
  { sort, group }: Arrangement,
  context: Context,
): TaskGroup<T>[] {
  const sorted = sortTasks(tasks, sort, context);
  if (group === "none") {
    return [{ id: "all", tasks: sorted }];
  }
  const { groups, find } = getGroups(group, context);
  const found = Map.groupBy(sorted, find);
  return groups.flatMap(({ id, title }) => {
    const tasks = found.get(id);
    return tasks ? { id, title, tasks } : [];
  });
}
