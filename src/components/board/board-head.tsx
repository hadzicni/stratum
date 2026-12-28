import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { NotebookTextIcon } from "lucide-react";

import { ArrangeButton } from "@/components/board/arrange-button";
import { FilterButton } from "@/components/board/board-filter";
import { ListHeader } from "@/components/lists/list-header";
import { ProjectHeader } from "@/components/projects/project-header";
import { Count } from "@/components/shared/count";
import { useDatePreferences } from "@/components/shared/date-preferences";
import {
  viewHeadClass,
  viewSummaryClass,
  ViewTools,
} from "@/components/shared/view-head";
import { Button } from "@/components/ui/button";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import type { BoardTask } from "@/db/tasks/task-queries";
import { formatLongDate, getDayParts } from "@/lib/dates/due-date";
import { getWeekday } from "@/lib/dates/week";
import type { DayCounts } from "@/lib/dates/year";
import { toggleNotes } from "@/lib/projects/project-notes";
import type { ArrangeBy, Arrangement } from "@/lib/tasks/arrangement";
import { countDue, isDayFinished } from "@/lib/tasks/board";
import {
  matchesFilter,
  toggle,
  type BoardFilter,
  type Due,
} from "@/lib/tasks/board-filter";
import { cn } from "@/lib/utils";

export type BoardProject = ProjectSummary & {
  /** Of all its tasks, also those that were done long ago. */
  counts: DayCounts;
  notes: ReactNode;
};

type Tasks = Parameters<typeof countDue>[0];

type DueSummaryProps = {
  tasks: Tasks;
  today: string;
  filter: BoardFilter;
  onFilter: (filter: BoardFilter) => void;
};

/** What is due and what is overdue, in one line. Each leads to these tasks alone. */
function DueSummary({ tasks, today, filter, onFilter }: DueSummaryProps) {
  const { due, overdue, done } = countDue(tasks, today);

  const filterBy = (value: Due, className: string, children: ReactNode) => (
    <button
      type="button"
      aria-pressed={filter.due.includes(value)}
      title="Show only these"
      className={cn(
        "relative rounded-sm underline decoration-transparent decoration-[1.5px] underline-offset-4 transition-[color,text-decoration-color] after:absolute after:-inset-x-1 after:-inset-y-2 hover:decoration-current/40 aria-pressed:decoration-current",
        className,
      )}
      onClick={() => onFilter({ ...filter, due: toggle(filter.due, value) })}
    >
      {children}
    </button>
  );

  return (
    <p className={viewSummaryClass}>
      {due > 0
        ? filterBy(
            "today",
            "hover:text-foreground aria-pressed:text-foreground",
            <>
              <Count value={due} /> due today
            </>,
          )
        : isDayFinished({ due, overdue, done })
          ? "All done for today"
          : "Nothing due today"}
      {overdue > 0 && (
        <>
          ,{" "}
          {filterBy(
            "overdue",
            "font-medium text-overdue",
            <>
              <Count value={overdue} /> overdue
            </>,
          )}
        </>
      )}
    </p>
  );
}

/**
 * Hangs from the edge of the sheet in the full color of the day, as above the sign-in. Once
 * all that was due is done, two more layers come out from under it.
 */
const DayBand = ({ date, finished }: { date: string; finished: boolean }) => (
  <span
    aria-hidden="true"
    data-weekday={getWeekday(date)}
    data-cleared={finished ? "" : undefined}
    className="group/band relative isolate -mt-[max(1rem,env(safe-area-inset-top))] w-15.5 shrink-0 self-stretch md:-mt-5 md:w-19"
  >
    <span className="absolute inset-x-px inset-y-0 rounded-b-2xl bg-day-solid/25 transition-transform delay-100 duration-travel ease-travel group-data-cleared/band:translate-y-2 md:group-data-cleared/band:translate-y-3" />
    <span className="absolute inset-x-px inset-y-0 rounded-b-2xl bg-day-solid/55 transition-transform duration-travel ease-travel group-data-cleared/band:translate-y-1 md:group-data-cleared/band:translate-y-1.5" />
    <span className="absolute inset-0 flex items-end justify-center rounded-b-2xl bg-day-solid pb-2.5 md:pb-3">
      <span className="date-number text-[2.5rem] tracking-[-0.03em] text-white md:text-[3.125rem]">
        {Number(date.slice(8))}
      </span>
    </span>
  </span>
);

/** The board of all tasks starts with the day. */
function TodayHead({
  children,
  finished,
  ...props
}: DueSummaryProps & {
  /** Next to "New task". */
  children: ReactNode;
  /** Whether all that was due is done, also what the filter hides. */
  finished: boolean;
}) {
  const { today } = props;
  const { weekday } = getDayParts(today, today);
  return (
    <header className={viewHeadClass}>
      <DayBand date={today} finished={finished} />
      <div className="mr-auto min-w-0">
        <h1 className="truncate font-title text-title">
          <span className="sr-only">Board, {formatLongDate(today)}</span>
          <span aria-hidden="true">{weekday}</span>
        </h1>
        <DueSummary {...props} />
      </div>
      <ViewTools>{children}</ViewTools>
    </header>
  );
}

/** What is above the board: a list, a project or the day. */
export function BoardHead({
  list,
  project,
  tasks,
  savedTasks,
  today,
  filter,
  onFilter,
  choices,
  arrangement,
  onArrange,
  sameForAll,
  showsNotes,
}: {
  list?: List;
  project?: BoardProject;
  /** All of the board, whatever the filter shows. */
  tasks: BoardTask[];
  /** The same without what is not saved yet. */
  savedTasks: BoardTask[];
  today: string;
  filter: BoardFilter;
  onFilter: (filter: BoardFilter) => void;
  choices: { lists: List[]; projects: ProjectSummary[] };
  arrangement: Arrangement;
  onArrange: (arrangement: Arrangement) => void;
  /** What the cards cannot be arranged by. */
  sameForAll: ArrangeBy[];
  showsNotes: boolean;
}) {
  const searchParams = useSearchParams();
  const { firstDay } = useDatePreferences();
  const summary = {
    // Counts what could be due, whether or not the rest is shown.
    tasks: tasks.filter((task) =>
      matchesFilter(task, { ...filter, due: [] }, today, firstDay),
    ),
    today,
    filter,
    onFilter,
  };
  const tools = (
    <>
      <FilterButton filter={filter} onChange={onFilter} {...choices} />
      <ArrangeButton
        arrangement={arrangement}
        onChange={onArrange}
        same={sameForAll}
      />
    </>
  );
  const countDone = (tasks: BoardTask[]) =>
    tasks.filter(({ completedAt }) => completedAt).length;

  if (list) {
    return (
      <ListHeader list={list} action={tools}>
        <DueSummary {...summary} />
      </ListHeader>
    );
  }
  if (project) {
    return (
      <ProjectHeader
        project={project}
        counts={{
          open: tasks.length - countDone(tasks),
          // The board only has the latest ones.
          done: project.counts.done - countDone(savedTasks) + countDone(tasks),
        }}
        today={today}
      >
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={showsNotes}
          className="aria-pressed:bg-foreground/8 max-md:size-9 max-md:px-0 beside:hidden max-md:[&_svg]:size-4.5"
          onClick={() =>
            window.history.replaceState(
              null,
              "",
              window.location.pathname + toggleNotes(searchParams),
            )
          }
        >
          <NotebookTextIcon />
          <span className="@max-2xl/head:sr-only">Notes</span>
        </Button>
        <span className={cn("contents", showsNotes && "max-beside:hidden")}>
          {tools}
        </span>
      </ProjectHeader>
    );
  }
  return (
    <TodayHead {...summary} finished={isDayFinished(countDue(tasks, today))}>
      {tools}
    </TodayHead>
  );
}
