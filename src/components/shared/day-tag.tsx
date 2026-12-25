import type { ReactNode } from "react";

import { getWeekday } from "@/lib/dates/week";
import { cn } from "@/lib/utils";

/** A date in the color of its weekday. */
export function DayTag({
  date,
  className,
  children,
}: {
  date: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      data-weekday={getWeekday(date)}
      className={cn(
        "rounded-md bg-day-tint px-1.5 font-medium text-day",
        // The open day of today already lies on this color.
        "in-data-today:bg-transparent in-data-today:px-0",
        className,
      )}
    >
      {children}
    </span>
  );
}
