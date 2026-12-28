import { parseDueDate } from "@/lib/dates/due-date";
import type { Repeat } from "@/lib/dates/repeat";
import { getTaskIds } from "@/lib/editor/blocks/block-ids";
import type { StoredFile } from "@/lib/files/files";
import { isId } from "@/lib/id";
import {
  MAX_IMPORT_PAGES,
  MAX_IMPORT_TASKS,
} from "@/lib/markdown/import-limits";
import { parseNewPages, type NewPage } from "@/lib/markdown/new-pages";
import { findPageIcon } from "@/lib/pages/page-icons";
import { parseProject } from "@/lib/projects/project-input";
import { isColumnLimit } from "@/lib/tasks/board";
import type { Notes } from "@/lib/tasks/notes";
import type { Priority } from "@/lib/tasks/priority";
import {
  parseListName,
  parseStatusTitle,
  parseTask,
  type Step,
} from "@/lib/tasks/task-input";

/** A project whose name and icon are those of its page. */
export type NewProject = {
  id: string;
  pageId: string;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
};

export type NewList = { name: string; icon: string | null };

export type NewStatus = { title: string; limit: number | null };

export type NewTask = {
  id: string;
  title: string;
  notes: Notes | null;
  /** The images and files that were sent before. */
  files: StoredFile[];
  steps: Step[];
  dueDate: string | null;
  dueTime: string | null;
  priority: Priority;
  repeat: Repeat | null;
  repeatStart: string | null;
  /** The name of one of the lists. */
  list: string | null;
  /** The title of one of the statuses. */
  status: string | null;
  projectId: string | null;
  /** Both are only set for a task that is written in a page. */
  pageId: string | null;
  blockId: string | null;
  waitsFor: string[];
  createdAt: string;
  completedAt: string | null;
};

/** What a browser made of files. Everything in it refers to something else in it. */
export type NewImport<Page = NewPage> = {
  pages: Page[];
  projects: NewProject[];
  /** The user may already have some of them, which are not added again. */
  lists: NewList[];
  statuses: NewStatus[];
  /** In the order of the board. */
  tasks: NewTask[];
};

/** What an import added, to undo it. */
export type ImportedIds = {
  /** The pages at the top level, also those of the projects. */
  pageIds: string[];
  projectIds: string[];
  /** The tasks that are not in a page. */
  taskIds: string[];
  listIds: string[];
  statusIds: string[];
};

export function parseNewStatus(value: unknown): NewStatus | null {
  const { title, limit = null } = Object(value);
  const result = parseStatusTitle(title);
  return "error" in result || !isColumnLimit(limit)
    ? null
    : { title: result.text, limit };
}

/** Checks an import as sent by a browser. */
export async function parseNewImport(
  value: unknown,
): Promise<NewImport | null> {
  const { projects, lists, statuses, tasks, ...rest } = Object(
    value,
  ) as Partial<Record<keyof NewImport, unknown>>;
  const pages = await parseNewPages(rest.pages);
  if (
    !pages ||
    !isArray(projects, pages.length) ||
    !isArray(lists, MAX_IMPORT_PAGES) ||
    !isArray(statuses, MAX_IMPORT_PAGES) ||
    !isArray(tasks, MAX_IMPORT_TASKS)
  ) {
    return null;
  }

  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const newProjects = projects.flatMap((project) => {
    const page = pagesById.get(Object(project).pageId);
    return (page && parseNewProject(project, page)) ?? [];
  });
  const newLists = lists.flatMap((list) => parseNewList(list) ?? []);
  const newStatuses = statuses.flatMap(
    (status) => parseNewStatus(status) ?? [],
  );
  const newTasks: NewTask[] = [];
  for (const task of tasks) {
    if (newTasks.length % 100 === 0) {
      // Others are answered in between.
      await new Promise((resolve) => setImmediate(resolve));
    }
    const newTask = parseNewTask(task);
    if (!newTask) {
      return null;
    }
    newTasks.push(newTask);
  }
  const all: NewImport = {
    pages,
    projects: newProjects,
    lists: newLists,
    statuses: newStatuses,
    tasks: newTasks,
  };
  return newProjects.length === projects.length &&
    newLists.length === lists.length &&
    newStatuses.length === statuses.length &&
    isComplete(all, pagesById)
    ? all
    : null;
}

const isArray = (value: unknown, max: number): value is unknown[] =>
  Array.isArray(value) && value.length <= max;

const areDifferent = (values: unknown[]) =>
  new Set(values).size === values.length;

/** Whether nothing refers to what is not there, or to what cannot have it. */
function isComplete(
  { projects, tasks }: NewImport,
  pages: ReadonlyMap<string, NewPage>,
): boolean {
  const projectsByPage = new Map(
    projects.map(({ id, pageId }) => [pageId, id]),
  );
  const projectIds = new Set(projects.map(({ id }) => id));
  const blocks = new Map(
    [...new Set(tasks.map(({ pageId }) => pageId))].map((id) => [
      id,
      new Set(getTaskIds((id && pages.get(id)?.content) || null)),
    ]),
  );
  return (
    areDifferent(projects.map(({ id }) => id)) &&
    projectsByPage.size === projects.length &&
    areDifferent(tasks.map(({ id }) => id)) &&
    tasks.every(
      ({ projectId, pageId, blockId }) =>
        (projectId === null || projectIds.has(projectId)) &&
        (pageId === null
          ? blockId === null
          : blockId !== null &&
            blocks.get(pageId)!.has(blockId) &&
            // One in the notes of a project belongs to that.
            (projectsByPage.get(pageId) ?? projectId) === projectId),
    ) &&
    !hasCircle(tasks)
  );
}

/** Whether tasks wait for each other in a circle, or for one that is not there. */
export function hasCircle(tasks: Pick<NewTask, "id" | "waitsFor">[]): boolean {
  const waiting = new Map(
    tasks.map(({ id, waitsFor }) => [id, new Set(waitsFor).size]),
  );
  const neededFor = new Map<string, string[]>();
  for (const { id, waitsFor } of tasks) {
    for (const other of new Set(waitsFor)) {
      const dependents = neededFor.get(other);
      if (dependents) {
        dependents.push(id);
      } else {
        neededFor.set(other, [id]);
      }
    }
  }
  const free = tasks.flatMap(({ id }) => (waiting.get(id) === 0 ? id : []));
  // Grows while it is read: each one that is free may free others.
  for (const id of free) {
    for (const next of neededFor.get(id) ?? []) {
      const left = waiting.get(next)! - 1;
      waiting.set(next, left);
      if (left === 0) {
        free.push(next);
      }
    }
  }
  return free.length < tasks.length;
}

/** Returns a project, or null if it or its page is not valid. */
export function parseNewProject(
  value: unknown,
  page: Pick<NewPage, "title" | "parentId" | "isFolder"> & {
    day?: string | null;
  },
): NewProject | null {
  const { id, pageId, startDate, endDate, completedAt } = Object(value);
  const project = parseProject({
    name: page.title,
    // The page has it.
    icon: null,
    startDate,
    endDate,
  });
  const completed = parseMoment(completedAt);
  return isId(id) &&
    isId(pageId) &&
    page.parentId === null &&
    !page.isFolder &&
    !page.day &&
    !("error" in project) &&
    completed !== undefined
    ? {
        id,
        pageId,
        startDate: project.startDate,
        endDate: project.endDate,
        completedAt: completed,
      }
    : null;
}

export function parseNewList(value: unknown): NewList | null {
  const { name, icon } = Object(value);
  const result = parseListName(name);
  return "error" in result || (icon !== null && !findPageIcon(icon))
    ? null
    : { name: result.text, icon };
}

/** Returns a task, or null if it is not valid. */
export function parseNewTask(value: unknown): NewTask | null {
  const { id, repeatStart, list, status, pageId, blockId, ...rest } =
    Object(value);
  const input = parseTask({ ...rest, listId: null });
  const listName = list === null ? { text: null } : parseListName(list);
  const statusTitle =
    status === null ? { text: null } : parseStatusTitle(status);
  const createdAt = parseMoment(rest.createdAt);
  const completedAt = parseMoment(rest.completedAt);
  if (
    "error" in input ||
    "error" in listName ||
    "error" in statusTitle ||
    !createdAt ||
    completedAt === undefined ||
    !isId(id) ||
    ![pageId, blockId].every((other) => other === null || isId(other))
  ) {
    return null;
  }
  const { projectId, steps, files, priority, waitsFor, dueTime, ...fields } =
    input;
  const start = parseDueDate(repeatStart);
  if (
    projectId === undefined ||
    !steps ||
    !files ||
    priority === undefined ||
    !waitsFor ||
    dueTime === undefined ||
    (start === null) !== (fields.repeat === null)
  ) {
    return null;
  }
  return {
    id,
    title: fields.title,
    notes: fields.notes,
    files,
    steps,
    dueDate: fields.dueDate,
    dueTime,
    priority,
    repeat: fields.repeat,
    repeatStart: start,
    list: listName.text,
    status: statusTitle.text,
    projectId,
    pageId,
    blockId,
    waitsFor,
    createdAt,
    completedAt,
  };
}

/** Returns a point in time as it is written in JSON, null for none, or undefined. */
function parseMoment(value: unknown): string | null | undefined {
  if (value === null) {
    return null;
  }
  const date = new Date(typeof value === "string" ? value : NaN);
  return !Number.isNaN(date.getTime()) &&
    // From when on dates are stored.
    parseDueDate(date.toISOString().slice(0, 10))
    ? date.toISOString()
    : undefined;
}

/** Checks what an import added as sent back by a browser. */
export function parseImportedIds(value: unknown): ImportedIds | null {
  const { pageIds, projectIds, taskIds, listIds, statusIds } = Object(value);
  const isValid = [pageIds, projectIds, taskIds, listIds, statusIds].every(
    (ids) => isArray(ids, MAX_IMPORT_TASKS) && ids.every(isId),
  );
  return isValid ? { pageIds, projectIds, taskIds, listIds, statusIds } : null;
}
