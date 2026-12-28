import type { JSONContent } from "@tiptap/core";

import { toStoredName, type StoredFile } from "@/lib/files/files";
import { isId } from "@/lib/id";
import type { PlannedFile, PlannedPage } from "@/lib/markdown/import";
import {
  MAX_IMPORT_SIZE,
  MAX_IMPORT_TASKS,
  type Attachment,
} from "@/lib/markdown/import-limits";
import type { Lost } from "@/lib/markdown/lost";
import {
  hasCircle,
  parseNewList,
  parseNewProject,
  parseNewStatus,
  parseNewTask,
  type NewImport,
  type NewTask,
} from "@/lib/markdown/new-import";
import { toTaskLine, toTaskText } from "@/lib/markdown/task-text";
import { findPageIcon } from "@/lib/pages/page-icons";
import { normalizeTitle } from "@/lib/pages/page-input";
import { readPriorityId } from "@/lib/tasks/priority";

export type PlannedData = Omit<NewImport, "pages"> & {
  /** Those of tasks, which have the ID of each until it is sent. */
  files: PlannedFile[];
  lost: Lost[];
};

type Files = {
  read: (name: string) => Attachment | undefined;
  /** Finds the page that a file of the export became. */
  getPage: (path: string) => PlannedPage | undefined;
};

/** An entry of a file, of which nothing is known yet. */
type Values = Record<string, unknown>;

/**
 * Reads what an export has besides its pages. The pages of projects become their notes,
 * and tasks that are written in a page are there again. Changes and adds to the pages.
 */
export async function planData(
  pages: PlannedPage[],
  { read, getPage }: Files,
): Promise<PlannedData> {
  const lost: Lost[] = [];

  async function readList(name: string): Promise<Values[]> {
    const file = read(name);
    if (!file) {
      return [];
    }
    try {
      if (file.size > MAX_IMPORT_SIZE) {
        throw new Error("Too large.");
      }
      const list: unknown = JSON.parse(await (await file.read()).text());
      if (!Array.isArray(list) || list.length > MAX_IMPORT_TASKS) {
        throw new Error("Not a list.");
      }
      return list.map((entry) => Object(entry) as Values);
    } catch {
      lost.push({ what: "data", name });
      return [];
    }
  }

  /** Leaves out what is not valid, but says so. */
  const keep = <T>(
    list: Values[],
    what: Lost["what"],
    read: (values: Values) => T | null,
  ): T[] =>
    list.flatMap((values) => {
      const item = read(values);
      if (item === null) {
        const name = values.name ?? values.title;
        lost.push({ what, ...(typeof name === "string" && name && { name }) });
        return [];
      }
      return [item];
    });

  function readIcon({ icon, name }: Values): string | null {
    const found = findPageIcon(icon)?.id ?? null;
    if (icon && !found) {
      lost.push({ what: "icon", name: `${icon}, of "${name}"` });
    }
    return found;
  }

  const lists = keep(await readList("lists.json"), "list", (values) =>
    parseNewList({ name: values.name, icon: readIcon(values) }),
  );

  const projectIds = new Map<unknown, string>();
  const projects = keep(
    await readList("projects.json"),
    "project",
    (values) => {
      const found =
        typeof values.notes === "string" ? getPage(values.notes) : undefined;
      const page: PlannedPage = {
        // Its notes may be missing or too long.
        ...(found ?? {
          id: crypto.randomUUID(),
          content: null,
        }),
        parentId: null,
        day: undefined,
        isFolder: false,
        title: typeof values.name === "string" ? values.name : "",
        icon: readIcon(values),
        // The notes of a project have no title to put it above.
        coverId: null,
        // They are next to its board, where neither can be changed.
        isWide: false,
        isLocked: false,
      };
      const project = parseNewProject(
        { ...values, id: crypto.randomUUID(), pageId: page.id },
        page,
      );
      if (project) {
        if (found) {
          Object.assign(found, page);
        } else {
          pages.push(page);
        }
        projectIds.set(values.notes, project.id);
      }
      return project;
    },
  );
  const projectsByPage = new Map(
    projects.map(({ id, pageId }) => [pageId, id]),
  );

  const [first, ...columns] = await readList("columns.json");
  // The columns at both ends are always there.
  const statuses = keep(
    first === undefined ? [] : columns.slice(0, -1),
    "column",
    parseNewStatus,
  );

  const exported = await readList("tasks.json");
  const taskIds = new Map(
    exported.map(({ id }) => [isId(id) ? id : null, crypto.randomUUID()]),
  );
  const files: PlannedFile[] = [];
  /** Plans the images and files of a task, and leaves out those that are missing. */
  const readTaskFiles = ({ files: values, title }: Values): StoredFile[] =>
    (Array.isArray(values) ? values : []).flatMap((value) => {
      const { name, path } = Object(value) as Values;
      const attachment = typeof path === "string" ? read(path) : undefined;
      if (!attachment) {
        lost.push({
          what: "file",
          name: `${typeof name === "string" ? toStoredName(name) : "A file"}, in "${title}"`,
        });
        return [];
      }
      const file = {
        id: crypto.randomUUID(),
        name: toStoredName(typeof name === "string" ? name : attachment.name),
      };
      files.push({ ...file, attachment, alt: "", isImage: false });
      return { ...file, size: attachment.size, type: null };
    });
  const places = new Map<NewTask, Place>();
  const blockIds = new Map<unknown, string>();
  const readTask = (values: Values): NewTask | null => {
    const task = parseNewTask({
      ...values,
      id: taskIds.get(values.id as string),
      steps: Array.isArray(values.steps)
        ? values.steps.map((step) => ({
            ...Object(step),
            id: crypto.randomUUID(),
          }))
        : [],
      files: readTaskFiles(values),
      priority: readPriorityId(values.priority),
      projectId: projectIds.get(values.project) ?? null,
      pageId: null,
      blockId: null,
      waitsFor: Array.isArray(values.waitsFor)
        ? values.waitsFor.flatMap((id) => taskIds.get(id) ?? [])
        : [],
    });
    const page =
      typeof values.page === "string" ? getPage(values.page) : undefined;
    if (task && page && isId(values.block)) {
      if (!blockIds.has(values.block)) {
        blockIds.set(values.block, crypto.randomUUID());
      }
      places.set(task, { page, blockId: blockIds.get(values.block)! });
    }
    return task;
  };
  let tasks = keep(exported, "task", readTask);
  const present = new Set(tasks.map(({ id }) => id));
  tasks.forEach((task) => {
    task.waitsFor = task.waitsFor.filter((id) => present.has(id));
  });
  if (hasCircle(tasks)) {
    // Someone else wrote that.
    lost.push({ what: "order" });
    tasks = tasks.map((task) => ({ ...task, waitsFor: [] }));
  }
  placeTasks(tasks, places, projectsByPage);
  return { lists, projects, statuses, tasks, files, lost };
}

type Place = { page: PlannedPage; blockId: string };

/**
 * Puts the tasks that are written in a page back there. The text of a page only has them
 * as to-dos, which are found by what the export makes of such a task. One that is not
 * there anymore is a task without a page.
 */
function placeTasks(
  tasks: NewTask[],
  places: ReadonlyMap<NewTask, Place>,
  projectsByPage: ReadonlyMap<string, string>,
) {
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const getLine = (task: NewTask) =>
    toLine(
      toTaskLine(
        toTaskText(
          {
            ...task,
            waitsFor: task.waitsFor.map((id) => {
              const { title, completedAt } = tasksById.get(id)!;
              return { title, done: completedAt !== null };
            }),
          },
          task.list ?? undefined,
        ),
      ),
      task.completedAt !== null,
    );
  const written = tasks.filter((task) => places.has(task));
  const byPage = Map.groupBy(written, (task) => places.get(task)!.page);
  for (const [page, inPage] of byPage) {
    // Those of a repeating task share a block, which shows one of them.
    const byBlock = Map.groupBy(inPage, (task) => places.get(task)!.blockId);
    const byLine = Map.groupBy(inPage, getLine);
    page.content =
      page.content &&
      replaceItems(page.content, (line) => {
        const task = byLine
          .get(line)
          ?.find((task) => byBlock.has(places.get(task)!.blockId));
        if (!task) {
          return undefined;
        }
        const { blockId } = places.get(task)!;
        for (const other of byBlock.get(blockId)!) {
          other.pageId = page.id;
          other.blockId = blockId;
          other.projectId = projectsByPage.get(page.id) ?? other.projectId;
        }
        byBlock.delete(blockId);
        return { type: "task", attrs: { id: blockId, text: task.title } };
      });
  }
}

/** What a to-do and a task have in common. */
const toLine = (text: string, done: boolean) =>
  `${done ? "x" : " "} ${normalizeTitle(text)}`;

/** Replaces some of the to-dos, and leaves the others in the lists around them. */
function replaceItems(
  node: JSONContent,
  replace: (line: string) => JSONContent | undefined,
): JSONContent {
  if (!node.content) {
    return node;
  }
  return {
    ...node,
    content: node.content.flatMap((child) => {
      if (child.type !== "taskList") {
        return replaceItems(child, replace);
      }
      const blocks: JSONContent[] = [];
      for (const item of child.content ?? []) {
        const block = replace(
          toLine(getText(item.content?.[0]), item.attrs?.checked === true),
        );
        const last = blocks.at(-1);
        if (block) {
          blocks.push(block);
        } else if (last?.type === "taskList") {
          last.content!.push(replaceItems(item, replace));
        } else {
          blocks.push({ ...child, content: [replaceItems(item, replace)] });
        }
      }
      return blocks;
    }),
  };
}

const getText = (node?: JSONContent): string =>
  node?.text ?? node?.content?.map(getText).join("") ?? "";
