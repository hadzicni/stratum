"use client";

import {
  startTransition,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDaysIcon,
  CalendarRangeIcon,
  CheckCheckIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  CirclePlusIcon,
  FilePlusIcon,
  LayersIcon,
  ListIcon,
  SearchIcon,
  SettingsIcon,
  SquareKanbanIcon,
  Trash2Icon,
} from "lucide-react";

import { addTaskAction, deleteTaskAction } from "@/app/actions";
import type { SearchResponse } from "@/app/api/search/route";
import { useCommandMenu } from "@/components/command-menu";
import { DayTag } from "@/components/day-tag";
import { HighlightedText } from "@/components/highlighted-text";
import { useCreatePage } from "@/components/new-page";
import { useNewTask } from "@/components/new-task";
import { PageIcon } from "@/components/page-icon";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useOfferUndo } from "@/components/undo";
import { VIEW_CHANGE } from "@/components/view-link";
import type { List } from "@/db/schema";
import { formatDueDate, getAddedMessage } from "@/lib/due-date";
import { getTaskHref, setFoundTask } from "@/lib/found-task";
import { getAncestors, getPageTitle, type PageNode } from "@/lib/page-tree";
import { getColumn } from "@/lib/board";
import { parseQuickAdd } from "@/lib/quick-add";
import { useRecentPages } from "@/lib/recent-pages";
import { REPEAT_LABELS } from "@/lib/repeat";
import {
  containsWords,
  findByName,
  getSearchWords,
  SEARCH_MAX_LENGTH,
} from "@/lib/search";
import { getWeekday } from "@/lib/week";

const SEARCH_AFTER_MS = 120;
const MAX_RECENT = 5;
const MAX_NAMES = 6;

const VIEWS = [
  { href: "/board", name: "Board", icon: SquareKanbanIcon },
  { href: "/week", name: "Week", icon: CalendarRangeIcon },
  { href: "/week/review", name: "Review of the week", icon: LayersIcon },
  { href: "/month", name: "Month", icon: CalendarDaysIcon },
  { href: "/completed", name: "Completed", icon: CheckCheckIcon },
  { href: "/trash", name: "Trash", icon: Trash2Icon },
  { href: "/settings", name: "Settings", icon: SettingsIcon },
] as const;

const TASK_ICONS = {
  todo: CircleIcon,
  doing: CircleDotIcon,
  done: CircleCheckIcon,
};

type Option = {
  id: string;
  icon: ReactNode;
  label: ReactNode;
  /** A second line, or a detail at the end of the first one. */
  excerpt?: ReactNode;
  detail?: ReactNode;
  /** Follows the detail, and is never cut off. */
  tag?: ReactNode;
  run: () => void;
};

type Section = { title: string; titleHidden?: boolean; options: Option[] };

type MenuProps = { pages: PageNode[]; lists: List[]; today: string };

/** Finds pages and tasks, goes to views, and adds something new. */
export function CommandMenu(props: MenuProps) {
  const { open, setOpen } = useCommandMenu();
  const currentId = /^\/pages\/([^/]+)/.exec(usePathname())?.[1];
  const recentIds = useRecentPages(currentId).filter((id) => id !== currentId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        title="Search and commands"
        titleHidden
        initialFocus={true}
        className="max-sm:h-full sm:max-w-xl"
      >
        <Menu {...props} recentIds={recentIds} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Menu({
  pages,
  lists,
  today,
  recentIds,
  close,
}: MenuProps & { recentIds: string[]; close: () => void }) {
  const id = useId();
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const { createPage } = useCreatePage();
  const newTask = useNewTask();
  const [text, setText] = useState("");
  const words = getSearchWords(text);
  const query = words.join(" ");
  const [found, setFound] = useState<SearchResponse & { query: string }>({
    query: "",
    pages: [],
    tasks: [],
  });
  const searching = found.query !== query;
  // Unset until the user moves the choice, so that it stays at the top.
  const [chosen, setChosen] = useState<{ text: string; id: string }>();
  const enterFor = useRef<string>(undefined);

  useEffect(() => {
    if (!query) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let result: SearchResponse = { pages: [], tasks: [] };
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          result = await response.json();
        }
      } catch {
        // Without a connection, the names of pages and lists still work.
      }
      if (!controller.signal.aborted) {
        setFound({ query, ...result });
      }
    }, SEARCH_AFTER_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function goTo(href: Parameters<typeof router.push>[0]) {
    close();
    router.push(href, { transitionTypes: [VIEW_CHANGE] });
  }

  const toPageOption = (
    page: Omit<PageNode, "parentId">,
    { prefix, excerpt }: { prefix: string; excerpt?: string },
  ): Option => ({
    id: `${prefix}-${page.id}`,
    icon: <PageIcon icon={page.icon} />,
    label: <HighlightedText text={getPageTitle(page)} words={words} />,
    detail: getAncestors(pages, page.id).map(getPageTitle).join(" / "),
    excerpt: excerpt && <HighlightedText text={excerpt} words={words} />,
    run: () => goTo(`/pages/${page.id}`),
  });

  function getTaskOption(): Option {
    const { title, dueDate, repeat, listId } = {
      title: text.trim(),
      repeat: null,
      ...parseQuickAdd(text, today, lists),
    };
    const date = dueDate === undefined ? today : dueDate;
    const list = lists.find(({ id }) => id === listId);
    return {
      id: "add-task",
      icon: (
        <CirclePlusIcon
          data-weekday={date && getWeekday(date)}
          className="text-day!"
        />
      ),
      label: <>Add task &ldquo;{title}&rdquo;</>,
      detail: [repeat && REPEAT_LABELS[repeat], list?.name]
        .filter(Boolean)
        .join(", "),
      tag: date && (
        <DayTag date={date}>
          {date === today ? "Today" : formatDueDate(date, today)}
        </DayTag>
      ),
      run() {
        close();
        startTransition(async () => {
          const { id, error } = await addTaskAction({
            title,
            notes: "",
            dueDate: date,
            repeat,
            listId: listId ?? null,
          });
          offerUndo(
            id
              ? {
                  message: getAddedMessage(title, date, today),
                  undo: () => deleteTaskAction(id),
                }
              : { message: error ?? "The task was not added." },
          );
        });
      },
    };
  }

  function getSections(): Section[] {
    if (!query) {
      const recent = recentIds
        .flatMap((id) => pages.find((page) => page.id === id) ?? [])
        .slice(0, MAX_RECENT);
      return [
        {
          title: "Recent pages",
          options: recent.map((page) => toPageOption(page, { prefix: "page" })),
        },
        { title: "Go to", options: VIEWS.map(toViewOption) },
        {
          title: "New",
          options: commands.map(toCommandOption),
        },
      ];
    }

    const named = findByName(pages, words, getPageTitle).slice(0, MAX_NAMES);
    const namedIds = new Set(named.map(({ id }) => id));
    // While a search runs, only what still fits remains from the last one.
    const foundPages = found.pages.filter(
      ({ id, title, excerpt }) =>
        !namedIds.has(id) &&
        (!searching || containsWords(`${title} ${excerpt}`, words)),
    );
    const foundTasks = found.tasks.filter(
      ({ title }) => !searching || containsWords(title, words),
    );
    return [
      {
        title: "Pages",
        options: named.map((page) => toPageOption(page, { prefix: "page" })),
      },
      {
        title: "Go to",
        options: [
          ...findByName(VIEWS, words, ({ name }) => name).map(toViewOption),
          ...findByName(lists, words, ({ name }) => name).map(
            ({ id, name }): Option => ({
              id: `list-${id}`,
              icon: <ListIcon />,
              label: <HighlightedText text={name} words={words} />,
              detail: "List",
              run: () => goTo(`/lists/${id}`),
            }),
          ),
        ],
      },
      {
        title: "Tasks",
        options: foundTasks.map((task) => {
          const TaskIcon = TASK_ICONS[getColumn(task)];
          return {
            id: `task-${task.id}`,
            icon: (
              <TaskIcon
                data-weekday={task.dueDate && getWeekday(task.dueDate)}
                className="text-day!"
              />
            ),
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
                {task.dueDate === today
                  ? "Today"
                  : formatDueDate(task.dueDate, today)}
              </DayTag>
            ),
            run() {
              setFoundTask(task.id);
              goTo(getTaskHref(task, today));
            },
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
        title: "New",
        options: [
          ...findByName(commands, words, ({ name }) => name).map(
            toCommandOption,
          ),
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
  ];

  const toCommandOption = ({
    name,
    icon: Icon,
    run,
  }: (typeof commands)[number]): Option => ({
    id: `command-${name}`,
    icon: <Icon />,
    label: <HighlightedText text={name} words={words} />,
    run,
  });

  const toViewOption = ({
    href,
    name,
    icon: Icon,
  }: (typeof VIEWS)[number]): Option => ({
    id: `view-${name}`,
    icon: <Icon />,
    label: <HighlightedText text={name} words={words} />,
    run: () => goTo(href),
  });

  const sections = getSections().filter(({ options }) => options.length > 0);
  const options = sections.flatMap((section) => section.options);
  const picked =
    chosen?.text === text
      ? options.find((option) => option.id === chosen.id)
      : undefined;
  const active = picked ?? options.at(0);
  const activeId = active && `${id}-${active.id}`;

  useEffect(() => {
    if (activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeId]);

  // Someone who types fast presses Enter before the results are there.
  const runLate = useEffectEvent(() => {
    if (enterFor.current === text) {
      active?.run();
    }
  });
  useEffect(() => {
    if (!searching) {
      runLate();
    }
  }, [searching]);

  function choose(option: Option) {
    setChosen({ text, id: option.id });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) {
      return;
    }
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      if (active) {
        const step = key === "ArrowDown" ? 1 : -1;
        const index = options.indexOf(active) + step + options.length;
        choose(options[index % options.length]);
      }
    } else if (key === "Enter") {
      if (picked || !searching || active?.id.startsWith("page-")) {
        active?.run();
      } else {
        enterFor.current = text;
      }
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b px-4">
        <SearchIcon className="size-4.5 shrink-0 text-muted-foreground" />
        <input
          role="combobox"
          aria-label="Search and commands"
          aria-expanded={options.length > 0}
          aria-controls={id}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          className="h-13 min-w-0 flex-1 bg-transparent text-[1rem] outline-none placeholder:text-muted-foreground"
          placeholder="Search, or type something new"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={SEARCH_MAX_LENGTH}
          value={text}
          onChange={(event) => {
            setText(event.currentTarget.value);
            enterFor.current = undefined;
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="-mr-1 shrink-0 rounded-sm px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground pointer-coarse:text-sm"
          onClick={close}
        >
          <span className="pointer-coarse:hidden">Esc</span>
          <span className="hidden pointer-coarse:inline">Close</span>
        </button>
      </div>
      <div
        id={id}
        role="listbox"
        aria-label="Results"
        className="min-h-0 overflow-y-auto overscroll-contain p-2 empty:hidden"
        // Keeps the focus in the field.
        onMouseDown={(event) => event.preventDefault()}
      >
        {sections.map(({ title, titleHidden, options }) => (
          <div
            key={title}
            role="group"
            aria-labelledby={`${id}-${title}`}
            className={titleHidden ? undefined : "not-first:mt-2"}
          >
            <div
              id={`${id}-${title}`}
              className={
                titleHidden
                  ? "sr-only"
                  : "px-2 py-1 text-sm font-medium text-muted-foreground"
              }
            >
              {title}
            </div>
            {options.map((option) => (
              <div
                key={option.id}
                id={`${id}-${option.id}`}
                role="option"
                aria-selected={option === active}
                className="flex min-h-9 cursor-default scroll-my-2 items-center gap-2.5 rounded-md px-2 py-1.5 aria-selected:bg-accent aria-selected:text-accent-foreground pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
                onPointerMove={() => choose(option)}
                onClick={option.run}
              >
                <span className="grid size-5 shrink-0 place-items-center">
                  {option.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 truncate">
                      {option.label}
                    </span>
                    {option.detail && (
                      <span className="max-w-2/5 shrink-0 truncate text-sm text-muted-foreground">
                        {option.detail}
                      </span>
                    )}
                    {option.tag && (
                      <span className="shrink-0 text-sm">{option.tag}</span>
                    )}
                  </span>
                  {option.excerpt && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {option.excerpt}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
