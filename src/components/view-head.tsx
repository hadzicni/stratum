import type { ReactNode } from "react";

import { NewTaskButton } from "@/components/new-task";

/** Around the title of a wide view. It starts at the edge of the sheet. */
export const viewHeadClass =
  "mb-3 flex h-21 items-end gap-3 md:mb-7 md:h-23 md:gap-4";

export const viewSummaryClass =
  "mt-1 truncate text-sm text-muted-foreground md:text-base";

/** What one can do with a wide view, next to its title. */
export const ViewTools = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-1.5 self-center md:self-start md:pt-1">
    {children}
    <NewTaskButton />
  </div>
);
