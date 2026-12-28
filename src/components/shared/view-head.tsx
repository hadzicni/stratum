import type { ReactNode } from "react";

import { Count } from "@/components/shared/count";
import { NewTaskButton } from "@/components/tasks/new-task";
import type { Day } from "@/lib/dates/week";

/** Around the title of a wide view. It starts at the edge of the sheet. */
export const viewHeadClass =
  "@container/head mb-3 flex h-21 items-end gap-3 md:mb-7 md:h-23 md:gap-4";

// On a phone, it may go on below the tools.
export const viewSummaryClass =
  "mt-1 truncate text-sm text-muted-foreground max-md:overflow-visible md:text-base";

/** What one can do with a wide view, next to its title. */
export const ViewTools = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-1.5 self-center max-md:gap-0 md:self-start md:pt-1">
    {children}
    <NewTaskButton />
  </div>
);

/** What there is on the days of a view. */
export const DaysSummary = ({
  days,
  week,
}: {
  days: Pick<Day<unknown>, "overdue" | "open" | "done">[];
  /** The number of the week in its year. */
  week?: number;
}) => {
  const open = days.flatMap(({ overdue, open }) => [...overdue, ...open]);
  const done = days.flatMap(({ done }) => done);
  return (
    <p className={viewSummaryClass}>
      {week !== undefined && `Week ${week} · `}
      {open.length + done.length === 0 ? (
        "Nothing planned"
      ) : (
        <>
          <Count value={open.length} /> open, <Count value={done.length} /> done
        </>
      )}
    </p>
  );
};
