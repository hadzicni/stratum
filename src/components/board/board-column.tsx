import { useId, type ReactNode } from "react";
import { PlusIcon } from "lucide-react";

import { Count } from "@/components/shared/count";
import { EmptyState } from "@/components/shared/empty-state";
import { ViewLink } from "@/components/shared/view-link";
import { Button } from "@/components/ui/button";
import { isInProgress, type Column, type ColumnId } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";

const getEmptyText = (column: ColumnId) =>
  column === "todo"
    ? "Nothing to do. Add a task, or write one inside a page."
    : column === "done"
      ? "What you finish stays here for seven days."
      : "Drag a task here.";

/** A column of the board, with its cards as children. */
export function BoardColumn({
  column: { id, title },
  count,
  menu,
  isShown,
  isNew,
  isBoardEmpty,
  isFiltered,
  doneBefore = 0,
  onAppeared,
  onAdd,
  children,
}: {
  column: Column;
  count: number;
  menu: ReactNode;
  /** Whether it is the one that small screens show. */
  isShown: boolean;
  /** Lets it appear, until `onAppeared`. */
  isNew: boolean;
  isBoardEmpty: boolean;
  isFiltered: boolean;
  /** How many tasks were completed too long ago to be in it. */
  doneBefore?: number;
  onAppeared: () => void;
  onAdd: () => void;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      data-column={id}
      data-doing={isInProgress(id) ? "" : undefined}
      className={cn(
        "relative min-h-48 min-w-0 flex-col lg:min-h-0 @2xl/board:flex @2xl/board:min-w-51 @2xl/board:flex-1",
        isShown ? "flex" : "hidden",
        isNew && "animate-in duration-calm ease-settle zoom-in-95 fade-in",
      )}
      data-glide={`column-${id}`}
      onAnimationEnd={({ target, currentTarget }) => {
        if (target === currentTarget) {
          onAppeared();
        }
      }}
    >
      <h2
        id={headingId}
        className="flex shrink-0 items-baseline gap-2 pr-8 pb-3 text-lg font-semibold tracking-tight @max-2xl/board:sr-only"
      >
        <span className="truncate">{title}</span>{" "}
        <Count value={count} className="font-normal text-muted-foreground" />
      </h2>
      {menu}
      <ul
        data-glide-clip=""
        className="flex flex-1 flex-col gap-0.5 rounded-t-xl pb-3 lg:overflow-y-auto"
      >
        {children}
        {id === "todo" && isBoardEmpty ? (
          <li className="pt-3 pb-6">
            <EmptyState drawing="board" title="Room for your tasks">
              Add the first one here, or write it inside a page.
            </EmptyState>
            <Button
              variant="outline"
              size="sm"
              aria-haspopup="dialog"
              className="mt-4"
              onClick={onAdd}
            >
              <PlusIcon />
              Add a task
            </Button>
          </li>
        ) : (
          count === 0 && (
            <li className="py-1 text-sm text-muted-foreground">
              {isFiltered
                ? "Nothing here with this filter."
                : id === "done" && doneBefore > 0
                  ? "Nothing in the last seven days."
                  : getEmptyText(id)}
            </li>
          )
        )}
        {id === "done" && (
          <li className="pt-3 text-sm">
            {doneBefore > 0 && (
              <p className="mb-1.5 text-muted-foreground">
                {doneBefore} {count > 0 && "more "}done earlier.
              </p>
            )}
            <ViewLink
              href="/completed"
              className="rounded-sm text-muted-foreground underline decoration-foreground/30 underline-offset-3 hover:text-foreground"
            >
              All completed tasks
            </ViewLink>
          </li>
        )}
      </ul>
    </section>
  );
}
