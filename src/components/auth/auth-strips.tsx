"use client";

import { useBrowserToday } from "@/hooks/use-browser-today";
import { FIRST_DAY_OF_WEEK, getWeekday } from "@/lib/dates/week";
import { cn } from "@/lib/utils";

const WEEKDAYS = Array.from(
  { length: 7 },
  (_, index) => (index + FIRST_DAY_OF_WEEK) % 7,
);

/**
 * The days of the week, hanging in from the top of the window. The one of today comes
 * down further and has its date. Decorative, so a screen reader leaves it out.
 */
export function AuthStrips() {
  const today = useBrowserToday();
  return (
    <div
      aria-hidden="true"
      className="flex h-[clamp(5.5rem,22dvh,13rem)] shrink-0 gap-1.5 select-none"
    >
      {WEEKDAYS.map((weekday) => {
        const isToday = today !== undefined && getWeekday(today) === weekday;
        return (
          <span
            key={weekday}
            data-weekday={weekday}
            className={cn(
              "flex flex-1 items-end justify-center rounded-b-xl transition-[height,background-color] duration-travel ease-travel",
              isToday ? "h-full bg-day-solid" : "h-3/5 bg-day-line",
            )}
          >
            {isToday && (
              <span className="date-number mb-3 animate-in text-white duration-calm fade-in">
                {Number(today.slice(-2))}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
