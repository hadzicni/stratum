import type { ProjectSummary } from "@/db/projects";
import type { Dependencies } from "@/db/dependencies";
import type { Page, Task } from "@/db/schema";
import { getColumn, type Column } from "@/lib/board";
import type { StoredFile } from "@/lib/files";
import {
  createFilePaths,
  createNames,
  getRelativeLink,
  toFileName,
} from "@/lib/markdown/paths";
import {
  pageToMarkdown,
  tasksToMarkdown,
  type MarkdownContext,
  type TaskText,
} from "@/lib/markdown/to-markdown";
import { getPageTitle } from "@/lib/page-tree";
import { getPriorityId, getPriorityLabel } from "@/lib/priority";
import { describeRepeat } from "@/lib/repeat";
import type { Template } from "@/lib/templates";
import { toDateString } from "@/lib/today";

export type ExportedPage = Pick<
  Page,
  "id" | "parentId" | "isFolder" | "title" | "icon" | "content" | "day"
> & {
  /** The project whose notes are in it. */
  projectId: string | null;
};

type ExportedTask = Task & Pick<Dependencies, "waitsFor">;

export type ExportedData = {
  /** In the order of the tree. */
  pages: ExportedPage[];
  tasks: ExportedTask[];
  /** The task that each block shows, by the ID of the block. */
  shownTasks: ReadonlyMap<string, ExportedTask>;
  lists: { id: string; name: string; icon: string | null }[];
  projects: ProjectSummary[];
  columns: Column[];
  templates: Pick<Template, "title" | "icon" | "content">[];
  /** All images and files, also those that nothing uses. */
  files: Pick<StoredFile, "id" | "name">[];
  birthDate: string | null;
  timeZone: string;
};

export type Archive = {
  /** The texts by their path. */
  texts: Record<string, string>;
  /** The paths of the images and files in them, by the ID. */
  files: ReadonlyMap<string, string>;
};

const DAYS = "Days";
const PROJECTS = "Projects";

const describeBlockers = ({ waitsFor }: ExportedTask) => {
  const open = waitsFor.filter(({ done }) => !done);
  return (
    open.length > 0 &&
    `waits for ${open.map(({ title }) => `"${title}"`).join(", ")}`
  );
};

/** Puts a task into words. The names say where else it belongs. */
export const toTaskText = (
  task: ExportedTask,
  ...names: (string | false | undefined)[]
): TaskText => ({
  title: task.title,
  notes: task.notes,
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

/**
 * Finds a file for each page. The pages inside it are in a folder next to it. What the
 * user made as a folder is only that.
 */
function getPaths(pages: ExportedPage[]): Map<string, string> {
  const getName = createNames();
  const inside = Map.groupBy(pages, ({ parentId }) => parentId);
  const paths = new Map<string, string>();
  const visit = (parentId: string | null, folder: string) => {
    for (const page of inside.get(parentId) ?? []) {
      const path = page.day
        ? getName(`pages/${DAYS}/`, page.day)
        : page.projectId
          ? getName(`pages/${PROJECTS}/`, toFileName(page.title))
          : getName(folder, toFileName(page.title));
      paths.set(page.id, path);
      visit(page.id, `${path}/`);
    }
  };
  // No page takes the name of the folder for the notes of days or projects.
  getName("pages/", DAYS);
  if (pages.some(({ projectId }) => projectId)) {
    getName("pages/", PROJECTS);
  }
  visit(null, "pages/");
  return paths;
}

/** Everything a user has written, as files. */
export function createArchive({
  pages,
  tasks,
  shownTasks,
  lists,
  projects,
  columns,
  templates,
  files,
  birthDate,
  timeZone,
}: ExportedData): Archive {
  const texts: Record<string, string> = {};
  const filePaths = createFilePaths(files);
  const paths = getPaths(pages);
  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const listNames = new Map(lists.map(({ id, name }) => [id, name]));
  const columnTitles = new Map(columns.map(({ id, title }) => [id, title]));
  const taskTitles = new Map(tasks.map(({ id, title }) => [id, title]));
  const projectNames = new Map(projects.map(({ id, name }) => [id, name]));
  const getProjectName = ({ projectId }: Task) =>
    projectId ? projectNames.get(projectId) : undefined;
  const getListName = ({ listId }: Task) =>
    listId ? listNames.get(listId) : undefined;
  const getPath = (id: string | null) => {
    const path = id && paths.get(id);
    return path
      ? `${path}${pagesById.get(id)?.isFolder ? "/" : ".md"}`
      : undefined;
  };

  const getContext = (from: string): MarkdownContext => ({
    getTask(blockId) {
      const task = shownTasks.get(blockId);
      return task && toTaskText(task, getListName(task));
    },
    getPage(id) {
      const page = pagesById.get(id);
      const path = getPath(id);
      return page && path
        ? { title: getPageTitle(page), url: getRelativeLink(from, path) }
        : undefined;
    },
    getTaskTitle: (id) => taskTitles.get(id),
    getFile(id) {
      const path = filePaths.getPath(id);
      return path && getRelativeLink(from, path);
    },
  });

  for (const page of pages) {
    const path = getPath(page.id);
    if (path && page.isFolder) {
      // An archive also takes a folder with nothing in it.
      texts[path] = "";
    } else if (path) {
      texts[path] = pageToMarkdown(
        { ...page, title: getPageTitle(page) },
        getContext(path),
      );
    }
  }

  const getName = createNames();
  for (const template of templates) {
    const path = `${getName("templates/", toFileName(template.title))}.md`;
    texts[path] = pageToMarkdown(
      { ...template, title: getPageTitle(template) },
      getContext(path),
    );
  }

  if (birthDate) {
    texts["profile.json"] =
      `${JSON.stringify({ dateOfBirth: birthDate }, null, 2)}\n`;
  }

  if (lists.length > 0) {
    texts["lists.json"] = `${JSON.stringify(
      lists.map(({ name, icon }) => ({ name, icon })),
      null,
      2,
    )}\n`;
  }

  if (projects.length > 0) {
    texts["projects.json"] = `${JSON.stringify(
      projects.map((project) => ({
        name: project.name,
        icon: project.icon,
        startDate: project.startDate,
        endDate: project.endDate,
        completedOn:
          project.completedAt && toDateString(project.completedAt, timeZone),
        notes: getPath(project.pageId) ?? null,
      })),
      null,
      2,
    )}\n`;
  }

  if (tasks.length > 0) {
    texts["tasks.md"] = tasksToMarkdown(
      "Tasks",
      columns.map(({ id, title }) => ({
        title,
        tasks: tasks
          .filter((task) => getColumn(task) === id)
          .map((task) => {
            const page = task.pageId ? pagesById.get(task.pageId) : undefined;
            return toTaskText(
              task,
              getListName(task),
              getProjectName(task),
              page && !page.projectId && `in "${getPageTitle(page)}"`,
            );
          }),
      })),
    );
    texts["tasks.json"] = `${JSON.stringify(
      tasks.map((task) => ({
        title: task.title,
        status: columnTitles.get(getColumn(task)),
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        priority: task.priority > 0 ? getPriorityId(task.priority) : null,
        repeat: task.repeat,
        list: getListName(task) ?? null,
        project: getProjectName(task) ?? null,
        notes: task.notes,
        steps: task.steps.map(({ title, done }) => ({ title, done })),
        waitsFor: task.waitsFor.map(({ title }) => title),
        page: getPath(task.pageId) ?? null,
        createdOn: toDateString(task.createdAt, timeZone),
        completedOn:
          task.completedAt && toDateString(task.completedAt, timeZone),
      })),
      null,
      2,
    )}\n`;
  }
  return { texts, files: filePaths.paths };
}
