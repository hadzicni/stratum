"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { CommandList } from "@/components/commands/command-list";
import { useCommandMenu } from "@/components/commands/command-menu";
import {
  MovePageActions,
  PageActions,
} from "@/components/commands/page-actions";
import { TaskActions } from "@/components/commands/task-actions";
import {
  useMenuSections,
  type MenuProps,
  type Subject,
} from "@/components/commands/use-menu-sections";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useShortcut } from "@/hooks/use-shortcut";
import { SEARCH_FAILED } from "@/hooks/use-search";
import { getVersionsHref } from "@/lib/pages/page-versions";
import { rememberRecent, useRecent } from "@/lib/recent";
import { getTaskHref, setFoundTask } from "@/lib/tasks/found-task";
import type { FoundTask } from "@/lib/tasks/to-found-task";
import { cn } from "@/lib/utils";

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
  const router = useRouter();
  /** The option whose actions the user has been in, which slide in and out. */
  const [lastId, setLastId] = useState<string>();

  function goTo(href: Parameters<typeof router.push>[0]) {
    close();
    router.push(href, { transitionTypes: [VIEW_CHANGE] });
  }

  function showActions(subject: Subject, optionId: string) {
    setLastId(optionId);
    onSubject(subject);
  }

  function showTask(task: FoundTask) {
    rememberRecent(task.id);
    setFoundTask(task.id);
    goTo(getTaskHref(task, today));
  }

  const { getSections, searching, searchFailed } = useMenuSections({
    allPages,
    pages,
    lists,
    projects,
    today,
    isAdmin,
    recentIds,
    text,
    onGo: goTo,
    onTask: showTask,
    onActions: showActions,
    close,
    reopen,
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
          note={searchFailed ? SEARCH_FAILED : undefined}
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
