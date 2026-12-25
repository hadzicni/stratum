import { useEffect, useRef, type ReactNode } from "react";

import { Count } from "@/components/shared/count";
import type { BoardTask } from "@/db/tasks/task-queries";
import { prefersLessMotion } from "@/lib/motion/motion";
import type { Column, ColumnId } from "@/lib/tasks/board";

/** Leads to each column on small screens, which only show one of them. */
export function ColumnPicker({
  columns,
  shown,
  onShow,
  children,
}: {
  columns: (Column & { tasks: BoardTask[] })[];
  shown: ColumnId;
  onShow: (column: ColumnId) => void;
  /** The menu of the column. */
  children: ReactNode;
}) {
  const picker = useRef<HTMLDivElement>(null);

  // The buttons may not all fit.
  useEffect(() => {
    const button = picker.current?.querySelector<HTMLElement>(
      `[data-shows="${shown}"]`,
    );
    if (button) {
      const middle = button.offsetLeft + button.offsetWidth / 2;
      picker.current!.scrollTo({
        left: middle - picker.current!.clientWidth / 2,
        behavior: prefersLessMotion() ? "auto" : "smooth",
      });
    }
  }, [shown, columns.length]);

  return (
    <div
      data-column-picker=""
      className="flex items-center gap-1 @2xl/board:hidden"
    >
      <div
        ref={picker}
        role="group"
        aria-label="Column to show"
        className="relative flex min-w-0 flex-1 [scrollbar-width:none] gap-4 overflow-x-auto"
      >
        {columns.map(({ id, title, tasks }) => (
          <button
            key={id}
            type="button"
            data-shows={id}
            aria-pressed={id === shown}
            className="h-11 min-w-max text-lg font-medium tracking-tight text-muted-foreground transition-[color,box-shadow] focus-visible:-outline-offset-2 aria-pressed:text-foreground aria-pressed:shadow-[inset_0_-2px_var(--foreground)]"
            onClick={() => onShow(id)}
          >
            <span className="inline-block max-w-40 truncate align-bottom">
              {title}
            </span>{" "}
            <Count
              value={tasks.length}
              className="font-normal text-muted-foreground"
            />
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
