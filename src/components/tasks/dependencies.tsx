"use client";

import { useEffect, useState, type RefObject } from "react";
import {
  CircleCheckIcon,
  CircleIcon,
  HourglassIcon,
  XIcon,
} from "lucide-react";

import type { PossibleBlocker } from "@/app/api/tasks/[id]/possible-blockers/route";
import { CommandList } from "@/components/commands/command-list";
import { TaskIcon } from "@/components/tasks/task-icon";
import { Button } from "@/components/ui/button";
import {
  DetailLabel,
  detailRowClass,
  DetailValue,
} from "@/components/ui/detail-row";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { RelatedTask } from "@/db/tasks/dependencies";
import { MAX_WAITS_FOR } from "@/lib/tasks/task-input";
import { cn } from "@/lib/utils";

const SEARCH_AFTER_MS = 120;

/** The mark of a task that waits for another one, which only its form says. */
export function WaitingTag({
  waitsFor,
  onBoard,
}: {
  waitsFor: RelatedTask[];
  onBoard: boolean;
}) {
  const open = waitsFor.filter(({ done }) => !done);
  if (open.length === 0) {
    return null;
  }
  const label = `Waits for ${open.map(({ title }) => `"${title}"`).join(", ")}`;
  return (
    <span title={label} className="flex shrink-0 items-center gap-1">
      <HourglassIcon aria-hidden="true" className="size-3.5" />
      <span className="sr-only">{label}</span>
      {!onBoard && <span aria-hidden="true">Waiting</span>}
    </span>
  );
}

/** Finds the tasks that a task could wait for, by their title. */
function usePossibleBlockers(taskId: string, query: string) {
  const [found, setFound] = useState<{
    query?: string;
    tasks: PossibleBlocker[];
    failed?: boolean;
  }>({ tasks: [] });

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        let result: Omit<typeof found, "query"> = { tasks: [], failed: true };
        try {
          const response = await fetch(
            `/api/tasks/${taskId}/possible-blockers?q=${encodeURIComponent(query)}`,
            { signal: controller.signal },
          );
          if (response.ok) {
            result = { tasks: await response.json() };
          }
        } catch {
          // It says that nothing could be loaded.
        }
        if (!controller.signal.aborted) {
          setFound({ query, ...result });
        }
      },
      query ? SEARCH_AFTER_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [taskId, query]);

  return { ...found, searching: found.query !== query };
}

/** The row that opens the search for what a task waits for. */
export function WaitsForPicker({
  taskId,
  waitsFor,
  onChange,
  buttonRef,
}: {
  taskId: string;
  waitsFor: RelatedTask[];
  onChange: (waitsFor: RelatedTask[]) => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const count = waitsFor.length;
  const text =
    count === 0 ? "None" : `${count} ${count === 1 ? "task" : "tasks"}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        ref={buttonRef}
        aria-label={`Waits for: ${text}`}
        className={detailRowClass}
      >
        <DetailLabel icon={<HourglassIcon />}>Waits for</DetailLabel>
        <DetailValue isSet={count > 0}>{text}</DetailValue>
      </PopoverTrigger>
      <PopoverContent
        label="Tasks to wait for"
        className="flex max-h-[min(22rem,var(--available-height))] w-84 max-w-[calc(100vw-1rem)] flex-col p-0"
      >
        <Search
          taskId={taskId}
          chosen={waitsFor}
          onChoose={({ id, title }) =>
            onChange([...waitsFor, { id, title, done: false }])
          }
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

/** Only rendered while it is open, since every task has one. */
function Search({
  taskId,
  chosen,
  onChoose,
  onClose,
}: {
  taskId: string;
  chosen: RelatedTask[];
  onChoose: (task: PossibleBlocker) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const { tasks, searching, failed } = usePossibleBlockers(taskId, text.trim());
  const full = chosen.length >= MAX_WAITS_FOR;
  const options = full
    ? []
    : tasks.filter(({ id }) => !chosen.some((other) => other.id === id));

  return (
    <CommandList
      label="Search tasks"
      placeholder="Search tasks"
      autoFocus
      text={text}
      onText={setText}
      searching={searching}
      isCertain={() => false}
      sections={[
        {
          title: "Open tasks",
          titleHidden: true,
          options: options.map((task) => ({
            id: task.id,
            icon: <TaskIcon task={{ ...task, completedAt: null }} />,
            label: task.title,
            run: () => {
              onChoose(task);
              setText("");
            },
          })),
        },
      ]}
      empty={
        full
          ? `A task can wait for ${MAX_WAITS_FOR} others at most.`
          : searching
            ? undefined
            : failed
              ? "The tasks could not be loaded."
              : text.trim()
                ? "No open task found that it could wait for."
                : "There is no other open task yet."
      }
      onClose={onClose}
    />
  );
}

/** Both directions: what a task waits for, and what waits for it. */
export function DependencyLists({
  waitsFor,
  neededFor,
  onRemove,
}: {
  waitsFor: RelatedTask[];
  neededFor: RelatedTask[];
  onRemove: (id: string) => void;
}) {
  return waitsFor.length + neededFor.length === 0 ? null : (
    <div className="grid gap-3 pt-3 pr-3 pl-(--start) text-sm">
      <RelatedTasks title="Waits for" tasks={waitsFor} onRemove={onRemove} />
      <RelatedTasks title="Needed for" tasks={neededFor} />
    </div>
  );
}

function RelatedTasks({
  title,
  tasks,
  onRemove,
}: {
  title: string;
  tasks: RelatedTask[];
  onRemove?: (id: string) => void;
}) {
  if (tasks.length === 0) {
    return null;
  }
  return (
    <section aria-label={title}>
      <h3 className="text-muted-foreground">{title}</h3>
      <ul>
        {tasks.map(({ id, title, done }) => (
          <li key={id} className="flex min-h-8 items-center gap-2">
            {done ? (
              <CircleCheckIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            ) : (
              <CircleIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            )}
            <span
              className={cn(
                "min-w-0 py-1 wrap-anywhere",
                done && "text-muted-foreground line-through decoration-1",
              )}
            >
              {title}
              {done && <span className="sr-only"> (done)</span>}
            </span>
            {onRemove && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="ml-auto text-muted-foreground"
                aria-label={`Do not wait for "${title}"`}
                onClick={() => onRemove(id)}
              >
                <XIcon />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
