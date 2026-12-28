"use client";

import type { Editor, Range } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { PlusIcon } from "lucide-react";

import { createPageAction } from "@/actions/pages";
import {
  rememberPage,
  rememberTask,
  useLinks,
} from "@/components/editor/mentions/links-context";
import {
  SuggestionMenu,
  type Suggestion,
} from "@/components/editor/menus/suggestion-menu";
import { PageIcon } from "@/components/pages/page-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { useDatePreferences } from "@/components/shared/date-preferences";
import { DayTag } from "@/components/shared/day-tag";
import { TaskIcon } from "@/components/tasks/task-icon";
import type { LinkedPage } from "@/db/pages/page-queries";
import { SEARCH_FAILED, useSearch } from "@/hooks/use-search";
import { useServerChange } from "@/hooks/use-server-change";
import { formatDue } from "@/lib/dates/due-date";
import { LINK_OPENING, linkQuery } from "@/lib/editor/menus/link-menu";
import { getPageTitle } from "@/lib/pages/page-tree";
import { useRecent } from "@/lib/recent";
import { containsWords, findByName, getSearchWords } from "@/lib/search";
import type { FoundTask } from "@/lib/tasks/to-found-task";

const MAX_PAGES = 6;
const MAX_PROJECTS = 4;
const MAX_TASKS = 5;

/** Offers pages and tasks to link to while the user types "[[" and a name. */
export function LinkMenu({
  editor,
  pageId,
}: {
  editor: Editor;
  pageId: string;
}) {
  const { pages: allPages, projects, today } = useLinks();
  const { clock } = useDatePreferences();
  const text = useEditorState({
    editor,
    selector: ({ editor }) => linkQuery.getQuery(editor.state)?.text ?? "",
  });
  const words = getSearchWords(text);
  const { tasks, failed } = useSearch(words.join(" "));
  const pages = allPages.filter(({ id, trashed }) => id !== pageId && !trashed);
  /** The project that a page has the notes of. */
  const getProject = ({ id }: LinkedPage) =>
    projects.find((project) => project.pageId === id);
  const recentIds = useRecent(pageId);
  const [, startCreate] = useServerChange();

  const insert = (
    type: "pageMention" | "taskMention",
    attrs: { id: string; title: string },
    range: Range,
  ) =>
    editor
      .chain()
      .focus()
      .insertContentAt(range, [
        { type, attrs },
        { type: "text", text: " " },
      ])
      .run();

  function insertPage(page: LinkedPage, range: Range) {
    rememberPage(page);
    insert("pageMention", { id: page.id, title: getPageTitle(page) }, range);
  }

  const create = (title: string, range: Range) =>
    startCreate(() => createPage(title, range));

  async function createPage(title: string, range: Range) {
    linkQuery.close(editor);
    const { id } = await createPageAction(pageId, title);
    if (!id || editor.isDestroyed) {
      return;
    }
    // The user may have gone on writing in the meantime.
    const { doc, selection } = editor.state;
    const typed =
      range.to <= doc.content.size &&
      doc.textBetween(range.from, range.to, "\n", "\n");
    insertPage(
      { id, isFolder: false, title, icon: null, trashed: false },
      typed === LINK_OPENING + title
        ? range
        : { from: selection.from, to: selection.from },
    );
  }

  const toSuggestion = (page: LinkedPage): Suggestion => ({
    id: page.id,
    icon: getProject(page) ? (
      <ProjectIcon icon={page.icon} />
    ) : (
      <PageIcon icon={page.icon} isFolder={page.isFolder} />
    ),
    name: getPageTitle(page),
    pick: (range) => insertPage(page, range),
  });

  const toTaskSuggestion = (task: FoundTask): Suggestion => ({
    id: task.id,
    icon: <TaskIcon task={task} />,
    name: (
      <span
        className={task.completedAt ? "text-muted-foreground line-through" : ""}
      >
        {task.title}
      </span>
    ),
    detail: task.dueDate && (
      <DayTag date={task.dueDate}>
        {formatDue({ ...task, dueDate: task.dueDate }, today, clock)}
      </DayTag>
    ),
    pick: (range) => {
      rememberTask(task);
      insert("taskMention", { id: task.id, title: task.title }, range);
    },
  });

  return (
    <SuggestionMenu
      editor={editor}
      query={linkQuery}
      label="Pages and tasks"
      width={352}
      empty="Type the name of a page or task."
      note={failed && words.length > 0 ? SEARCH_FAILED : undefined}
      getGroups={() => {
        const recent = recentIds.flatMap(
          (id) => pages.find((page) => page.id === id) ?? [],
        );
        const found =
          words.length > 0
            ? findByName(pages, words, getPageTitle)
            : [...new Set([...recent, ...pages])];
        const title = text.trim();
        const exists = pages.some(
          (page) => page.title.toLowerCase() === title.toLowerCase(),
        );
        return [
          {
            title: "Pages",
            suggestions: found
              .filter((page) => !getProject(page))
              .slice(0, MAX_PAGES)
              .map(toSuggestion),
          },
          {
            title: "Projects",
            suggestions: found
              .filter(getProject)
              .slice(0, MAX_PROJECTS)
              .map(toSuggestion),
          },
          {
            title: "Tasks",
            // The last answer stays until the next one, as long as it still fits.
            suggestions: tasks
              .filter(
                ({ title }) => words.length > 0 && containsWords(title, words),
              )
              .slice(0, MAX_TASKS)
              .map(toTaskSuggestion),
          },
          {
            title: "New",
            titleHidden: true,
            suggestions:
              title && !exists
                ? [
                    {
                      id: "new",
                      icon: <PlusIcon className="mx-0.5" />,
                      name: <>New page &ldquo;{title}&rdquo;</>,
                      detail: "Inside this one",
                      pick: (range) => create(title, range),
                    },
                  ]
                : [],
          },
        ];
      }}
    />
  );
}
