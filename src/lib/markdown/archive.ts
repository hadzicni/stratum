import type { ProjectSummary } from "@/db/projects/projects";
import type { Page, Task } from "@/db/schema";
import type { Dependencies } from "@/db/tasks/dependencies";
import type { StoredFile } from "@/lib/files/files";
import {
  createFilePaths,
  createNames,
  DAYS,
  getRelativeLink,
  toFileName,
} from "@/lib/markdown/paths";
import { toTaskText } from "@/lib/markdown/task-text";
import {
  pageToMarkdown,
  tasksToMarkdown,
  type MarkdownContext,
} from "@/lib/markdown/to-markdown";
import { getPageTitle } from "@/lib/pages/page-tree";
import type { Template } from "@/lib/pages/templates";
import { getColumn, type Column } from "@/lib/tasks/board";
import { getPriorityId } from "@/lib/tasks/priority";

export type ExportedPage = Pick<
  Page,
  | "id"
  | "parentId"
  | "isFolder"
  | "title"
  | "icon"
  | "coverId"
  | "isWide"
  | "isLocked"
  | "content"
  | "day"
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
};

export type Archive = {
  /** The texts by their path. */
  texts: Record<string, string>;
  /** The paths of the images and files in them, by the ID. */
  files: ReadonlyMap<string, string>;
};

const PROJECTS = "Projects";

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
}: ExportedData): Archive {
  const texts: Record<string, string> = {};
  const filePaths = createFilePaths(files);
  const paths = getPaths(pages);
  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const listNames = new Map(lists.map(({ id, name }) => [id, name]));
  const columnTitles = new Map(columns.map(({ id, title }) => [id, title]));
  const taskTitles = new Map(tasks.map(({ id, title }) => [id, title]));
  const projectsById = new Map(
    projects.map((project) => [project.id, project]),
  );
  const getProject = ({ projectId }: Task) =>
    projectId ? projectsById.get(projectId) : undefined;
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
    texts["profile.json"] = toJson({ dateOfBirth: birthDate });
  }

  if (lists.length > 0) {
    texts["lists.json"] = toJson(
      lists.map(({ name, icon }) => ({ name, icon })),
    );
  }

  if (projects.length > 0) {
    texts["projects.json"] = toJson(
      projects.map((project) => ({
        name: project.name,
        icon: project.icon,
        startDate: project.startDate,
        endDate: project.endDate,
        completedAt: project.completedAt,
        notes: getPath(project.pageId) ?? null,
      })),
    );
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
              getProject(task)?.name,
              page && !page.projectId && `in "${getPageTitle(page)}"`,
            );
          }),
      })),
      getContext("tasks.md"),
    );
    texts["columns.json"] = toJson(
      columns.map(({ title, limit = null }) => ({ title, limit })),
    );
    texts["tasks.json"] = toJson(
      tasks.map((task) => ({
        id: task.id,
        title: task.title,
        // The stage it is in, or was in before it got done. None is the first column.
        status: (task.statusId && columnTitles.get(task.statusId)) ?? null,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        priority: task.priority > 0 ? getPriorityId(task.priority) : null,
        repeat: task.repeat,
        repeatStart: task.repeatStart,
        list: getListName(task) ?? null,
        // Several projects can have the same name, but not the same notes.
        project: getPath(getProject(task)?.pageId ?? null) ?? null,
        notes: task.notes,
        files: task.files.flatMap(({ id, name }) => {
          const path = filePaths.getPath(id);
          return path ? { name, path } : [];
        }),
        steps: task.steps.map(({ title, done }) => ({ title, done })),
        waitsFor: task.waitsFor.map(({ id }) => id),
        page: getPath(task.pageId) ?? null,
        block: task.blockId,
        createdAt: task.createdAt,
        completedAt: task.completedAt,
      })),
    );
  }
  return { texts, files: filePaths.paths };
}

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
