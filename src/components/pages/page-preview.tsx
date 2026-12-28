"use client";

import { useEffect, useState, type ReactElement } from "react";
import { PreviewCard } from "@base-ui/react/preview-card";

import type {
  PagePreview,
  PreviewTask,
} from "@/app/api/pages/[id]/preview/route";
import {
  LinksProvider,
  rememberTask,
} from "@/components/editor/mentions/links-context";
import { PageContent } from "@/components/editor/page-content";
import { PageIcon } from "@/components/pages/page-icon";
import { useDatePreferences } from "@/components/shared/date-preferences";
import { DayTag } from "@/components/shared/day-tag";
import { TaskIcon } from "@/components/tasks/task-icon";
import { popupClass } from "@/components/ui/menu";
import { formatDue } from "@/lib/dates/due-date";
import { getPageTitle } from "@/lib/pages/page-tree";
import { cn } from "@/lib/utils";

const OPENS_AFTER_MS = 450;
const KEPT_FOR_MS = 20_000;

const loaded = new Map<
  string,
  { at: number; preview: Promise<PagePreview | null> }
>();

/** Loads the beginning of a page, unless it was loaded just before. */
function loadPreview(id: string): Promise<PagePreview | null> {
  const known = loaded.get(id);
  if (known && Date.now() - known.at < KEPT_FOR_MS) {
    return known.preview;
  }
  const preview = fetch(`/api/pages/${id}/preview`)
    .then((response): Promise<PagePreview> | null =>
      response.ok ? response.json() : null,
    )
    // Without a connection, it stays a link like any other.
    .catch(() => null);
  loaded.set(id, { at: Date.now(), preview });
  return preview;
}

/**
 * Shows the beginning of a page next to a link to it, while the pointer rests on the
 * link or it has the focus. It only appears once it is loaded.
 */
export function WithPagePreview({
  id,
  selected = false,
  children,
}: {
  id: string;
  /** Whether the link is selected in the editor, which gives it no focus. */
  selected?: boolean;
  children: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<PagePreview | null>(null);

  async function load() {
    const preview = await loadPreview(id);
    preview?.linkedTasks.forEach(rememberTask);
    setPreview(preview);
  }

  useEffect(() => {
    if (!selected) {
      return;
    }
    const timer = setTimeout(() => {
      load();
      setOpen(true);
    }, OPENS_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setOpen(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, id]);

  // Next.js keeps hidden pages, where it would still be open later.
  useEffect(() => () => setOpen(false), []);

  return (
    <PreviewCard.Root open={open && preview !== null} onOpenChange={setOpen}>
      <PreviewCard.Trigger
        delay={OPENS_AFTER_MS}
        closeDelay={150}
        render={children}
        onPointerEnter={({ pointerType }) => {
          if (pointerType !== "touch") {
            load();
          }
        }}
        onFocus={load}
      />
      <PreviewCard.Portal>
        <PreviewCard.Positioner
          className="z-40"
          align="start"
          sideOffset={8}
          collisionPadding={12}
        >
          <PreviewCard.Popup
            className={cn(
              popupClass,
              "w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl",
            )}
          >
            {preview && <Preview {...preview} />}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

/** The page as a small sheet that goes on below its edge. */
function Preview({
  title,
  icon,
  inside,
  content,
  tasks,
  linkedPages,
  today,
}: PagePreview) {
  return (
    // The link leads to the page. Nothing in the preview does something else.
    <div inert className="px-4 pt-3.5">
      <p className="flex items-center gap-2 text-base font-semibold tracking-tight [&_svg]:size-4.5 [&_svg]:text-muted-foreground">
        <PageIcon icon={icon} isFolder={inside !== null} />
        <span className="min-w-0 truncate">{getPageTitle({ title })}</span>
      </p>
      {inside && inside.length > 0 ? (
        <ul className="mt-1.5 space-y-1 pb-3.5">
          {inside.map((page) => (
            <li
              key={page.id}
              className="flex items-center gap-2 text-sm [&_svg]:size-4 [&_svg]:text-muted-foreground"
            >
              <PageIcon icon={page.icon} isFolder={page.isFolder} />
              <span className="min-w-0 truncate">{getPageTitle(page)}</span>
            </li>
          ))}
        </ul>
      ) : content ? (
        <LinksProvider
          pages={linkedPages}
          linkedTasks={[]}
          lists={[]}
          projects={[]}
          columns={[]}
          today={today}
        >
          <div className="mt-1.5 max-h-64 [zoom:0.84] overflow-hidden mask-b-from-60%">
            <PageContent
              content={content}
              tasks={[]}
              lists={[]}
              projects={[]}
              columns={[]}
              today={today}
              renderTask={(blockId, text) => (
                <TaskLine
                  task={tasks.find((task) => task.blockId === blockId)}
                  text={text}
                  today={today}
                />
              )}
            />
          </div>
        </LinksProvider>
      ) : (
        <p className="mt-1 pb-3.5 text-sm text-muted-foreground">
          {inside
            ? "Nothing is in this folder yet."
            : "Nothing is written here yet."}
        </p>
      )}
    </div>
  );
}

function TaskLine({
  task,
  text,
  today,
}: {
  task: PreviewTask | undefined;
  text: string;
  today: string;
}) {
  const { clock } = useDatePreferences();
  const title = task?.title ?? text;
  if (!title.trim()) {
    return null;
  }
  return (
    <div className="flex items-center gap-2.5 py-1 [&_svg]:size-4.5 [&_svg]:shrink-0">
      <TaskIcon
        task={task ?? { dueDate: null, statusId: null, completedAt: null }}
      />
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          (!task || task.completedAt) && "text-muted-foreground line-through",
        )}
      >
        {title}
      </span>
      {task?.dueDate && (
        <DayTag date={task.dueDate} className="shrink-0 text-sm">
          {formatDue({ ...task, dueDate: task.dueDate }, today, clock)}
        </DayTag>
      )}
    </div>
  );
}
