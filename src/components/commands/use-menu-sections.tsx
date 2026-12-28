import type { Route } from "next";
import { CirclePlusIcon, FilePlusIcon, SearchIcon } from "lucide-react";

import { addTaskAction, deleteTaskAction } from "@/actions/tasks";
import type { Option, Section } from "@/components/commands/command-list";
import { useMenuCommands } from "@/components/commands/use-menu-commands";
import { ADMIN_VIEWS, VIEWS, type View } from "@/components/commands/views";
import { ListIcon } from "@/components/lists/list-icon";
import { useCreatePage } from "@/components/pages/new-page";
import { PageIcon } from "@/components/pages/page-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { HighlightedText } from "@/components/search/highlighted-text";
import { useDatePreferences } from "@/components/shared/date-preferences";
import { DayTag } from "@/components/shared/day-tag";
import { useOfferUndo } from "@/components/shared/undo";
import { TaskIcon } from "@/components/tasks/task-icon";
import type { PageSummary } from "@/db/pages/page-queries";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { useSearch } from "@/hooks/use-search";
import { useServerChange } from "@/hooks/use-server-change";
import { formatDue, getAddedMessage } from "@/lib/dates/due-date";
import {
  getAncestors,
  getPageTitle,
  type PageNode,
} from "@/lib/pages/page-tree";
import { rememberRecent, sortByRecent } from "@/lib/recent";
import { containsWords, findByName, getSearchWords } from "@/lib/search";
import type { Column } from "@/lib/tasks/board";
import { getPriorityLabel, NO_PRIORITY } from "@/lib/tasks/priority";
import { parseTaskTags } from "@/lib/tasks/task-tags";
import type { FoundTask } from "@/lib/tasks/to-found-task";

const MAX_RECENT = 5;
const MAX_NAMES = 6;

export type MenuProps = {
  pages: PageSummary[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  isAdmin: boolean;
};

/** The found task or page whose actions are shown. */
export type Subject =
  { task: FoundTask } | { page: PageSummary; moving?: boolean };

/** Everything that the command menu shows for a text, or while there is none. */
export function useMenuSections({
  allPages,
  pages,
  lists,
  projects,
  today,
  isAdmin,
  recentIds,
  text,
  onGo,
  onTask,
  onActions,
  close,
  reopen,
}: Omit<MenuProps, "columns"> & {
  /** Also those of projects, which `pages` does not have. */
  allPages: PageSummary[];
  recentIds: string[];
  text: string;
  onGo: (href: Route) => void;
  onTask: (task: FoundTask) => void;
  /** Shows what can be done with what an option stands for. */
  onActions: (subject: Subject, optionId: string) => void;
  close: () => void;
  /** Shows the same text again. */
  reopen: () => void;
}) {
  const { clock } = useDatePreferences();
  const [, startAdd] = useServerChange();
  const offerUndo = useOfferUndo();
  const { createPage } = useCreatePage();
  const commands = useMenuCommands({ today, close, createPage });
  const words = getSearchWords(text);
  const query = words.join(" ");
  const found = useSearch(query);
  const searching = found.query !== query;
  const views: View[] = isAdmin ? [...VIEWS, ...ADMIN_VIEWS] : [...VIEWS];

  const toPageOption = (
    page: Omit<PageNode, "parentId">,
    { prefix, excerpt }: { prefix: string; excerpt?: string },
  ): Option => ({
    id: `${prefix}-${page.id}`,
    icon: <PageIcon icon={page.icon} isFolder={page.isFolder} />,
    label: <HighlightedText text={getPageTitle(page)} words={words} />,
    detail: getAncestors(allPages, page.id).map(getPageTitle).join(" / "),
    excerpt: excerpt && <HighlightedText text={excerpt} words={words} />,
    run: () => onGo(`/pages/${page.id}`),
    // What can be done with a project is in its view.
    more: page.projectId
      ? undefined
      : () => {
          const subject = pages.find(({ id }) => id === page.id);
          if (subject) {
            onActions({ page: subject }, `${prefix}-${page.id}`);
          }
        },
  });

  const toListOption = ({ id, name, icon }: List): Option => ({
    id: `list-${id}`,
    icon: <ListIcon icon={icon} />,
    label: <HighlightedText text={name} words={words} />,
    detail: "List",
    run: () => onGo(`/lists/${id}`),
  });

  const toProjectOption = ({
    id,
    name,
    icon,
    completedAt,
  }: ProjectSummary): Option => ({
    id: `project-${id}`,
    icon: <ProjectIcon icon={icon} />,
    label: <HighlightedText text={name} words={words} />,
    detail: completedAt ? "Completed project" : "Project",
    run: () => onGo(`/projects/${id}`),
  });

  function getTaskOption(): Option {
    const {
      title,
      listId,
      priority = NO_PRIORITY,
    } = parseTaskTags(text, { lists }) ?? { title: text.trim() };
    const list = lists.find(({ id }) => id === listId);
    return {
      id: "add-task",
      icon: <CirclePlusIcon />,
      label: <>Add task &ldquo;{title}&rdquo;</>,
      detail: [list?.name, priority > 0 && getPriorityLabel(priority)]
        .filter(Boolean)
        .join(", "),
      run() {
        close();
        startAdd(async () => {
          offerUndo(null);
          const { id, error } = await addTaskAction({
            title,
            notes: null,
            dueDate: null,
            repeat: null,
            listId: listId ?? null,
            priority,
          });
          offerUndo(
            id
              ? {
                  message: getAddedMessage(title, null, today),
                  undo: () => deleteTaskAction(id),
                }
              : { message: error ?? "The task was not added." },
          );
          // What was typed is not lost.
        }, reopen);
      },
    };
  }

  function getSections(): Section[] {
    if (!query) {
      const recent = recentIds
        .flatMap((id): Option[] => {
          const page = pages.find((page) => page.id === id);
          const list = lists.find((list) => list.id === id);
          const project = projects.find((project) => project.id === id);
          return page
            ? [toPageOption(page, { prefix: "page" })]
            : list
              ? [toListOption(list)]
              : project
                ? [toProjectOption(project)]
                : [];
        })
        .slice(0, MAX_RECENT);
      return [
        { title: "Recent", options: recent },
        { title: "Go to", options: views.map(toViewOption) },
        { title: "Do", options: commands.map(toCommandOption) },
      ];
    }

    const byRecent = <T,>(items: readonly T[], getId: (item: T) => string) =>
      sortByRecent(items, recentIds, getId);
    const named = findByName(
      byRecent(pages, ({ id }) => id),
      words,
      getPageTitle,
    ).slice(0, MAX_NAMES);
    const namedIds = new Set(named.map(({ id }) => id));
    // While a search runs, only what still fits remains from the last one.
    const foundPages = found.pages.filter(
      ({ id, title, excerpt }) =>
        !namedIds.has(id) &&
        (!searching || containsWords(`${title} ${excerpt}`, words)),
    );
    const foundTasks = byRecent(
      found.tasks.filter(
        ({ title }) => !searching || containsWords(title, words),
      ),
      ({ id }) => id,
    );
    return [
      {
        title: "Pages",
        options: named.map((page) => toPageOption(page, { prefix: "page" })),
      },
      {
        title: "Go to",
        options: [
          ...findByName(
            byRecent(views, ({ name }) => name),
            words,
            ({ name }) => name,
          ).map(toViewOption),
          ...findByName(
            byRecent(lists, ({ id }) => id),
            words,
            ({ name }) => name,
          ).map(toListOption),
          ...findByName(
            byRecent(projects, ({ id }) => id),
            words,
            ({ name }) => name,
          ).map(toProjectOption),
        ],
      },
      {
        title: "Tasks",
        options: foundTasks.map((task) => {
          return {
            id: `task-${task.id}`,
            icon: <TaskIcon task={task} />,
            label: (
              <span
                className={
                  task.completedAt ? "text-muted-foreground line-through" : ""
                }
              >
                <HighlightedText text={task.title} words={words} />
              </span>
            ),
            detail: task.page && getPageTitle(task.page),
            tag: task.dueDate && (
              <DayTag date={task.dueDate}>
                {formatDue({ ...task, dueDate: task.dueDate }, today, clock)}
              </DayTag>
            ),
            run: () => onTask(task),
            more: () => onActions({ task }, `task-${task.id}`),
          };
        }),
      },
      {
        title: "Text in pages",
        options: foundPages.map((page) =>
          toPageOption(page, { prefix: "text", excerpt: page.excerpt }),
        ),
      },
      {
        title: "Do",
        options: [
          ...findByName(
            byRecent(commands, ({ name }) => name),
            words,
            ({ name }) => name,
          ).map(toCommandOption),
          getTaskOption(),
          {
            id: "add-page",
            icon: <FilePlusIcon />,
            label: <>Create page &ldquo;{text.trim()}&rdquo;</>,
            run() {
              close();
              createPage(null, text.trim());
            },
          },
        ],
      },
      {
        title: "Search",
        titleHidden: true,
        options: [
          {
            id: "all",
            icon: <SearchIcon />,
            label: "Show all results",
            run: () => onGo(`/search?q=${encodeURIComponent(text.trim())}`),
          },
        ],
      },
    ];
  }

  const toCommandOption = ({
    name,
    icon: Icon,
    run,
  }: (typeof commands)[number]): Option => ({
    id: `command-${name}`,
    icon: <Icon />,
    label: <HighlightedText text={name} words={words} />,
    run() {
      rememberRecent(name);
      run();
    },
  });

  const toViewOption = ({ href, name, icon: Icon }: View): Option => ({
    id: `view-${name}`,
    icon: <Icon />,
    label: <HighlightedText text={name} words={words} />,
    run() {
      rememberRecent(name);
      onGo(href);
    },
  });

  return {
    getSections,
    searching,
    searchFailed: found.failed && query !== "" && !searching,
  };
}
