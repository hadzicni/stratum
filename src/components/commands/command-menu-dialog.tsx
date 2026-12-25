"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDaysIcon,
  CalendarIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  CirclePlusIcon,
  CircleUserIcon,
  FilePlusIcon,
  FolderDownIcon,
  FolderPlusIcon,
  FolderUpIcon,
  KeyboardIcon,
  LayersIcon,
  MoonIcon,
  NewspaperIcon,
  NotebookPenIcon,
  PanelLeftIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  SquareKanbanIcon,
  SunIcon,
  SunMoonIcon,
  TargetIcon,
  ScrollTextIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { useTheme } from "next-themes";

import { addTaskAction, deleteTaskAction } from "@/actions/tasks";
import { useOpenDayNote } from "@/components/calendar/day-note";
import {
  CommandList,
  type Option,
  type Section,
} from "@/components/commands/command-list";
import { useCommandMenu } from "@/components/commands/command-menu";
import {
  MovePageActions,
  PageActions,
} from "@/components/commands/page-actions";
import { useShortcuts } from "@/components/commands/shortcuts";
import { TaskActions } from "@/components/commands/task-actions";
import { useWhatsNew } from "@/components/layout/whats-new";
import { ListIcon } from "@/components/lists/list-icon";
import { useNewFolder } from "@/components/pages/new-folder";
import { useCreatePage } from "@/components/pages/new-page";
import { PageIcon } from "@/components/pages/page-icon";
import { useNewProject } from "@/components/projects/new-project";
import { ProjectIcon } from "@/components/projects/project-icon";
import { HighlightedText } from "@/components/search/highlighted-text";
import { DayTag } from "@/components/shared/day-tag";
import { useOfferUndo } from "@/components/shared/undo";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { useNewTask } from "@/components/tasks/new-task";
import { TaskIcon } from "@/components/tasks/task-icon";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useSidebar } from "@/components/ui/sidebar";
import type { PageSummary } from "@/db/page-queries";
import type { ProjectSummary } from "@/db/projects";
import type { List } from "@/db/schema";
import { useImport } from "@/hooks/use-import";
import { useSearch } from "@/hooks/use-search";
import { useServerChange } from "@/hooks/use-server-change";
import { useSetTheme } from "@/hooks/use-set-theme";
import { useShortcut } from "@/hooks/use-shortcut";
import { formatDue, getAddedMessage } from "@/lib/dates/due-date";
import { downloadEverything } from "@/lib/files/download";
import {
  getAncestors,
  getPageTitle,
  type PageNode,
} from "@/lib/pages/page-tree";
import { getVersionsHref } from "@/lib/pages/page-versions";
import { rememberRecent, sortByRecent, useRecent } from "@/lib/recent";
import { containsWords, findByName, getSearchWords } from "@/lib/search";
import type { Column } from "@/lib/tasks/board";
import { getTaskHref, setFoundTask } from "@/lib/tasks/found-task";
import { getPriorityLabel, NO_PRIORITY } from "@/lib/tasks/priority";
import { parseTaskTags } from "@/lib/tasks/task-tags";
import type { FoundTask } from "@/lib/tasks/to-found-task";
import { getToggledTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const MAX_RECENT = 5;
const MAX_NAMES = 6;

const VIEWS = [
  { href: "/board", name: "Board", icon: SquareKanbanIcon },
  { href: "/week", name: "Week", icon: CalendarRangeIcon },
  { href: "/week/review", name: "Review of the week", icon: LayersIcon },
  { href: "/month", name: "Month", icon: CalendarDaysIcon },
  { href: "/year", name: "Year", icon: CalendarIcon },
  { href: "/completed", name: "Completed", icon: CheckCheckIcon },
  { href: "/projects", name: "Projects", icon: TargetIcon },
  { href: "/trash", name: "Trash", icon: Trash2Icon },
  { href: "/profile", name: "Profile", icon: CircleUserIcon },
  { href: "/settings", name: "Settings", icon: SettingsIcon },
] as const;

const ADMIN_VIEWS = [
  { href: "/admin", name: "Admin", icon: ShieldIcon },
  { href: "/admin/accounts", name: "Accounts", icon: UsersIcon },
  { href: "/admin/log", name: "Admin log", icon: ScrollTextIcon },
] as const;

type View = (typeof VIEWS)[number] | (typeof ADMIN_VIEWS)[number];

type MenuProps = {
  pages: PageSummary[];
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
  isAdmin: boolean;
};

/** The found task or page whose actions are shown. */
type Subject = { task: FoundTask } | { page: PageSummary; moving?: boolean };

/** One level up, from where a page moves to its actions, and from there to all. */
const getParent = (subject: Subject): Subject | undefined =>
  "page" in subject && subject.moving ? { page: subject.page } : undefined;

/** Finds pages and tasks and changes them, goes to views, and adds something new. */
export function CommandMenu(props: MenuProps) {
  const { open, setOpen } = useCommandMenu();
  const pathname = usePathname();
  const currentId = /^\/(?:pages|lists|projects)\/([^/]+)/.exec(pathname)?.[1];
  const recentIds = useRecent(currentId).filter((id) => id !== currentId);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState<Subject>();

  useShortcut("/", () => {
    // These move the focus to their own field instead.
    if (pathname !== "/search" && pathname !== "/admin/accounts") {
      setOpen(true);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(open, { reason }) => {
        if (!open && subject && reason === "escape-key") {
          setSubject(getParent(subject));
        } else {
          setOpen(open);
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          setText("");
          setSubject(undefined);
        }
      }}
    >
      <DialogContent
        title="Search and commands"
        titleHidden
        initialFocus={true}
        className="max-sm:h-full sm:max-w-xl"
      >
        <Menu
          {...props}
          recentIds={recentIds}
          text={text}
          onText={setText}
          subject={subject}
          onSubject={setSubject}
          close={() => setOpen(false)}
          reopen={() => {
            setText(text);
            setOpen(true);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function Menu({
  pages: allPages,
  lists,
  projects,
  columns,
  today,
  isAdmin,
  recentIds,
  text,
  onText,
  subject,
  onSubject,
  close,
  reopen,
}: MenuProps & {
  recentIds: string[];
  text: string;
  onText: (text: string) => void;
  subject?: Subject;
  onSubject: (subject?: Subject) => void;
  close: () => void;
  /** Shows the same text again. */
  reopen: () => void;
}) {
  // The notes of a project are found with it.
  const pages = useMemo(
    () => allPages.filter(({ projectId }) => !projectId),
    [allPages],
  );
  const [, startAdd] = useServerChange();
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const { createPage } = useCreatePage();
  const newFolder = useNewFolder();
  const newProject = useNewProject();
  const newTask = useNewTask();
  const shortcuts = useShortcuts();
  const whatsNew = useWhatsNew();
  const { chooseFiles } = useImport();
  const { openDayNote } = useOpenDayNote();
  const sidebar = useSidebar();
  const { resolvedTheme, systemTheme, theme } = useTheme();
  const setTheme = useSetTheme();
  const words = getSearchWords(text);
  const query = words.join(" ");
  const found = useSearch(query);
  const searching = found.query !== query;
  const views: View[] = isAdmin ? [...VIEWS, ...ADMIN_VIEWS] : [...VIEWS];
  /** The option whose actions the user has been in, which slide in and out. */
  const [lastId, setLastId] = useState<string>();

  function goTo(href: Parameters<typeof router.push>[0]) {
    close();
    router.push(href, { transitionTypes: [VIEW_CHANGE] });
  }

  const toPageOption = (
    page: Omit<PageNode, "parentId">,
    { prefix, excerpt }: { prefix: string; excerpt?: string },
  ): Option => ({
    id: `${prefix}-${page.id}`,
    icon: <PageIcon icon={page.icon} isFolder={page.isFolder} />,
    label: <HighlightedText text={getPageTitle(page)} words={words} />,
    detail: getAncestors(allPages, page.id).map(getPageTitle).join(" / "),
    excerpt: excerpt && <HighlightedText text={excerpt} words={words} />,
    run: () => goTo(`/pages/${page.id}`),
    // What can be done with a project is in its view.
    more: page.projectId
      ? undefined
      : () => {
          const subject = pages.find(({ id }) => id === page.id);
          if (subject) {
            showActions({ page: subject }, `${prefix}-${page.id}`);
          }
        },
  });

  const toListOption = ({ id, name, icon }: List): Option => ({
    id: `list-${id}`,
    icon: <ListIcon icon={icon} />,
    label: <HighlightedText text={name} words={words} />,
    detail: "List",
    run: () => goTo(`/lists/${id}`),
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
    run: () => goTo(`/projects/${id}`),
  });

  function showActions(subject: Subject, optionId: string) {
    setLastId(optionId);
    onSubject(subject);
  }

  function showTask(task: FoundTask) {
    rememberRecent(task.id);
    setFoundTask(task.id);
    goTo(getTaskHref(task, today));
  }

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
            notes: "",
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
                {formatDue({ ...task, dueDate: task.dueDate }, today)}
              </DayTag>
            ),
            run: () => showTask(task),
            more: () => showActions({ task }, `task-${task.id}`),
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
            run: () => goTo(`/search?q=${encodeURIComponent(text.trim())}`),
          },
        ],
      },
    ];
  }

  const commands = [
    {
      name: "New task",
      icon: CirclePlusIcon,
      run() {
        close();
        newTask.setOpen(true);
      },
    },
    {
      name: "New page",
      icon: FilePlusIcon,
      run() {
        close();
        createPage(null);
      },
    },
    {
      name: "New folder",
      icon: FolderPlusIcon,
      run() {
        close();
        newFolder(null);
      },
    },
    {
      name: "New project",
      icon: TargetIcon,
      run() {
        close();
        newProject.setOpen(true);
      },
    },
    {
      name: "Note of today",
      icon: NotebookPenIcon,
      run() {
        close();
        openDayNote(today);
      },
    },
    {
      name: `Switch to the ${resolvedTheme === "dark" ? "light" : "dark"} theme`,
      icon: resolvedTheme === "dark" ? SunIcon : MoonIcon,
      run() {
        close();
        setTheme(getToggledTheme(resolvedTheme, systemTheme));
      },
    },
    // On a phone, the bar at the bottom opens it.
    ...(sidebar.isMobile
      ? []
      : [
          {
            name: sidebar.open ? "Collapse the sidebar" : "Expand the sidebar",
            icon: PanelLeftIcon,
            run() {
              close();
              sidebar.toggleSidebar();
            },
          },
        ]),
    {
      name: "Import files",
      icon: FolderUpIcon,
      run() {
        close();
        chooseFiles();
      },
    },
    {
      name: "Download everything",
      icon: FolderDownIcon,
      run() {
        close();
        downloadEverything();
      },
    },
    {
      name: "Keyboard shortcuts",
      icon: KeyboardIcon,
      run() {
        close();
        shortcuts.setOpen(true);
      },
    },
    {
      name: "What's new",
      icon: NewspaperIcon,
      run() {
        close();
        whatsNew.setOpen(true);
      },
    },
    ...(theme === "system"
      ? []
      : [
          {
            name: "Use the theme of the system",
            icon: SunMoonIcon,
            run() {
              close();
              setTheme("system");
            },
          },
        ]),
  ];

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
      goTo(href);
    },
  });

  const level = !subject ? 0 : "page" in subject && subject.moving ? 2 : 1;
  const [shown, setShown] = useState({ level, side: "left" });
  if (shown.level !== level) {
    setShown({ level, side: level > shown.level ? "right" : "left" });
  }
  const actions = {
    onBack: () => onSubject(subject && getParent(subject)),
    onClose: close,
  };
  return (
    <div
      key={level}
      data-side={shown.side}
      className={cn("flex min-h-0 flex-col", lastId && "command-level")}
    >
      {subject && "task" in subject ? (
        <TaskActions
          task={subject.task}
          lists={lists}
          projects={projects}
          columns={columns}
          today={today}
          open={() => showTask(subject.task)}
          {...actions}
        />
      ) : subject?.moving ? (
        <MovePageActions
          page={subject.page}
          pages={pages}
          recentIds={recentIds}
          {...actions}
        />
      ) : subject ? (
        <PageActions
          page={subject.page}
          open={() => goTo(`/pages/${subject.page.id}`)}
          onVersions={() => goTo(getVersionsHref(subject.page.id))}
          onMove={() => onSubject({ page: subject.page, moving: true })}
          {...actions}
        />
      ) : (
        <CommandList
          label="Search and commands"
          placeholder="Search, or type something new"
          text={text}
          onText={onText}
          sections={getSections()}
          searching={searching}
          // Pages are found by name without the search.
          isCertain={({ id }) => id.startsWith("page-")}
          autoFocus={lastId !== undefined}
          initialId={lastId}
          onClose={close}
        />
      )}
    </div>
  );
}
