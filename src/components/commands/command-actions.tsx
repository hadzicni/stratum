"use client";

import { useState } from "react";
import {
  CalendarArrowUpIcon,
  CalendarOffIcon,
  CopyPlusIcon,
  CornerDownRightIcon,
  CornerLeftUpIcon,
  FileDownIcon,
  FileSymlinkIcon,
  HistoryIcon,
  LinkIcon,
  SquareArrowOutUpRightIcon,
  StarIcon,
  StarOffIcon,
  Trash2Icon,
} from "lucide-react";

import { movePageAction, setPageFavoriteAction } from "@/actions/pages";
import { CommandList, type Option } from "@/components/commands/command-list";
import { PageIcon } from "@/components/pages/page-icon";
import { HighlightedText } from "@/components/search/highlighted-text";
import { DayTag } from "@/components/shared/day-tag";
import { useOfferUndo } from "@/components/shared/undo";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { TaskIcon } from "@/components/tasks/task-icon";
import type { PageSummary } from "@/db/pages";
import type { ProjectSummary } from "@/db/projects";
import type { List } from "@/db/schema";
import { useChangeTasks } from "@/hooks/use-change-tasks";
import { useCopyLink } from "@/hooks/use-copy-link";
import { useDuplicatePage } from "@/hooks/use-duplicate-page";
import { useServerChange } from "@/hooks/use-server-change";
import { useTrashPage } from "@/hooks/use-trash-page";
import { formatDueDate } from "@/lib/dates/due-date";
import { addDays } from "@/lib/dates/week";
import { downloadPage } from "@/lib/files/download";
import {
  getAncestors,
  getPageTitle,
  getSubtreeIds,
  listInTreeOrder,
} from "@/lib/pages/page-tree";
import { sortByRecent } from "@/lib/recent";
import { findByName, getSearchWords } from "@/lib/search";
import { getColumn, type Column } from "@/lib/tasks/board";
import { PRIORITIES } from "@/lib/tasks/priority";
import type { TasksChange } from "@/lib/tasks/task-changes";
import type { FoundTask } from "@/lib/tasks/to-found-task";

/** An option that is found by its name. */
type Action = Omit<Option, "label"> & { name: string };

type ActionsProps = {
  open: () => void;
  onBack: () => void;
  onClose: () => void;
};

/** Keeps what the text finds, or everything while there is none. */
function findActions(actions: Action[], text: string): Option[] {
  const words = getSearchWords(text);
  const found = words.length
    ? findByName(actions, words, ({ name }) => name)
    : actions;
  return found.map(({ name, ...option }) => ({
    ...option,
    label: <HighlightedText text={name} words={words} />,
  }));
}

/** Changes the status, date or priority of a task that was found. */
export function TaskActions({
  task,
  lists,
  projects,
  columns,
  today,
  open,
  onBack,
  onClose,
}: ActionsProps & {
  task: FoundTask;
  lists: List[];
  projects: ProjectSummary[];
  columns: Column[];
  today: string;
}) {
  const [text, setText] = useState("");
  const changeTasks = useChangeTasks({ today, lists, projects, columns });
  const [, startChange] = useServerChange();
  const column = getColumn(task);

  function change(change: TasksChange) {
    onClose();
    startChange(() => changeTasks([task], change));
  }

  const toDateAction = (name: string, date: string): Action => ({
    id: `date-${name}`,
    name,
    icon: <CalendarArrowUpIcon />,
    tag: <DayTag date={date}>{formatDueDate(date, today)}</DayTag>,
    run: () => change({ dueDate: date }),
  });

  const dates = [
    { name: "Today", date: today },
    { name: "Tomorrow", date: addDays(today, 1) },
    { name: "Next week", date: addDays(today, 7) },
  ].filter(({ date }) => date !== task.dueDate);

  return (
    <CommandList
      label={`Actions for "${task.title}"`}
      placeholder="Status, date, priority or action"
      subject={{ icon: <TaskIcon task={task} />, title: task.title, onBack }}
      text={text}
      onText={setText}
      empty="Nothing fits. Try a status."
      sections={[
        {
          title: "Status",
          options: findActions(
            columns
              .filter(({ id }) => id !== column)
              .map(({ id, title }) => ({
                id,
                name: title,
                icon: (
                  <TaskIcon
                    task={{
                      dueDate: task.dueDate,
                      statusId: id === "todo" ? null : id,
                      completedAt: id === "done" ? new Date() : null,
                    }}
                  />
                ),
                run: () => change({ column: id }),
              })),
            text,
          ),
        },
        {
          title: "Move to",
          options: task.completedAt
            ? []
            : [
                ...findActions(
                  dates.map(({ name, date }) => toDateAction(name, date)),
                  text,
                ),
                ...(task.dueDate && !task.repeat
                  ? findActions(
                      [
                        {
                          id: "no-date",
                          name: "No date",
                          icon: <CalendarOffIcon />,
                          run: () => change({ dueDate: null }),
                        },
                      ],
                      text,
                    )
                  : []),
              ],
        },
        {
          title: "Priority",
          options: findActions(
            PRIORITIES.filter(({ priority }) => priority !== task.priority).map(
              ({ priority, id, label }) => ({
                id: `priority-${id}`,
                name: label,
                icon: <PriorityMark priority={priority} className="size-4" />,
                run: () => change({ priority }),
              }),
            ),
            text,
          ),
        },
        {
          title: "Task",
          options: findActions(
            [
              {
                id: "open",
                name: "Show the task",
                icon: <SquareArrowOutUpRightIcon />,
                run: open,
              },
              {
                id: "delete",
                name: "Delete",
                icon: <Trash2Icon />,
                run: () => change({ deleted: true }),
              },
            ],
            text,
          ),
        },
      ]}
      onClose={onClose}
    />
  );
}

/** Copies or marks a page that was found, or leads to where it can move. */
export function PageActions({
  page,
  open,
  onVersions,
  onMove,
  onBack,
  onClose,
}: ActionsProps & {
  page: PageSummary;
  onVersions: () => void;
  onMove: () => void;
}) {
  const [text, setText] = useState("");
  const copyLink = useCopyLink();
  const duplicatePage = useDuplicatePage();
  const trashPage = useTrashPage();
  const [, startChange] = useServerChange();
  const title = getPageTitle(page);
  const favorite = page.favoritedAt !== null;

  function run(action: () => Promise<void>) {
    onClose();
    startChange(action);
  }

  return (
    <CommandList
      label={`Actions for "${title}"`}
      placeholder="Find an action"
      subject={{
        icon: <PageIcon icon={page.icon} isFolder={page.isFolder} />,
        title,
        onBack,
      }}
      text={text}
      onText={setText}
      empty="Nothing fits."
      sections={[
        {
          title: "Page",
          titleHidden: true,
          options: findActions(
            [
              {
                id: "open",
                name: "Open",
                icon: <CornerDownRightIcon />,
                run: open,
              },
              // The note of a day stays with its day.
              ...(page.day
                ? []
                : [
                    {
                      id: "move",
                      name: "Move into a page or folder",
                      icon: <FileSymlinkIcon />,
                      run: onMove,
                      more: onMove,
                    },
                  ]),
              {
                id: "favorite",
                name: favorite ? "Remove from favorites" : "Add to favorites",
                icon: favorite ? <StarOffIcon /> : <StarIcon />,
                run: () => run(() => setPageFavoriteAction(page.id, !favorite)),
              },
              {
                id: "copy-link",
                name: "Copy link",
                icon: <LinkIcon />,
                run() {
                  onClose();
                  void copyLink(page.id);
                },
              },
              {
                id: "duplicate",
                name: "Duplicate",
                icon: <CopyPlusIcon />,
                run: () => run(() => duplicatePage(page)),
              },
              ...(page.isFolder
                ? []
                : [
                    {
                      id: "download",
                      name: "Download as Markdown",
                      icon: <FileDownIcon />,
                      run() {
                        onClose();
                        downloadPage(page.id);
                      },
                    },
                    {
                      id: "versions",
                      name: "Earlier versions",
                      icon: <HistoryIcon />,
                      run: onVersions,
                    },
                  ]),
              {
                id: "trash",
                name: "Move to trash",
                icon: <Trash2Icon />,
                run: () => run(() => trashPage(page)),
              },
            ],
            text,
          ),
        },
      ]}
      onClose={onClose}
    />
  );
}

/** Lets the user choose the page or folder that a page moves into. */
export function MovePageActions({
  page,
  pages,
  recentIds,
  onBack,
  onClose,
}: Omit<ActionsProps, "open"> & {
  page: PageSummary;
  pages: PageSummary[];
  recentIds: string[];
}) {
  const [text, setText] = useState("");
  const [, startMove] = useServerChange();
  const offerUndo = useOfferUndo();
  const title = getPageTitle(page);
  const words = getSearchWords(text);
  const excluded = getSubtreeIds(pages, page.id);
  const targets = listInTreeOrder(pages).filter(
    ({ id, day }) => !excluded.has(id) && id !== page.parentId && !day,
  );
  const found = sortByRecent(
    words.length ? findByName(targets, words, getPageTitle) : targets,
    recentIds,
    ({ id }) => id,
  );

  function moveTo(target: PageSummary | null) {
    const siblings = pages.filter(({ parentId }) => parentId === page.parentId);
    const next = siblings[siblings.indexOf(page) + 1];
    onClose();
    startMove(async () => {
      offerUndo(null);
      const { moved } = await movePageAction(page.id, target?.id ?? null, null);
      offerUndo(
        moved
          ? {
              message: target
                ? `Moved "${title}" into "${getPageTitle(target)}"`
                : `Moved "${title}" to the top level`,
              undo: async () => {
                await movePageAction(page.id, page.parentId, next?.id ?? null);
              },
            }
          : { message: "The page was not moved." },
      );
    });
  }

  return (
    <CommandList
      label={`Move "${title}" into`}
      placeholder="Move into page or folder"
      subject={{
        icon: <PageIcon icon={page.icon} isFolder={page.isFolder} />,
        title,
        onBack,
      }}
      text={text}
      onText={setText}
      empty={words.length ? "Nothing found." : "There is nothing to move into."}
      sections={[
        {
          title: "Move into",
          options: [
            ...(page.parentId && !words.length
              ? [
                  {
                    id: "top",
                    icon: <CornerLeftUpIcon />,
                    label: "Top level",
                    run: () => moveTo(null),
                  },
                ]
              : []),
            ...found.map((target) => ({
              id: target.id,
              icon: <PageIcon icon={target.icon} isFolder={target.isFolder} />,
              label: (
                <HighlightedText text={getPageTitle(target)} words={words} />
              ),
              detail: getAncestors(pages, target.id)
                .map(getPageTitle)
                .join(" / "),
              run: () => moveTo(target),
            })),
          ],
        },
      ]}
      onClose={onClose}
    />
  );
}
