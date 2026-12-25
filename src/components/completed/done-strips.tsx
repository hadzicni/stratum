import type { CSSProperties } from "react";

import { formatLongDate, getDayParts } from "@/lib/dates/due-date";
import { addDays, getWeekday } from "@/lib/dates/week";
import { cn } from "@/lib/utils";

/** How many days there are strips for, including today. */
export const STRIP_DAYS = 28;

/** Up to here, a strip fills in equal steps, so that quiet weeks look quiet. */
const FULL_AT_LEAST = 6;

/** The last four weeks as strips, filled by how much got done on each day. */
export function DoneStrips({
  counts,
  listed,
  today,
}: {
  counts: Map<string, number>;
  /** The days that are on the page, to jump to. */
  listed: Set<string>;
  today: string;
}) {
  const full = Math.max(FULL_AT_LEAST, ...counts.values());
  const days = Array.from({ length: STRIP_DAYS }, (_, index) =>
    addDays(today, index + 1 - STRIP_DAYS),
  );
  return (
    <ol
      aria-label="The last four weeks"
      className="@container mb-10 flex gap-1 sm:gap-1.5"
    >
      {days.map((date, index) => {
        const count = counts.get(date) ?? 0;
        const name = `${formatLongDate(date)}: ${count} done`;
        const strip = (
          <>
            <span className="sr-only">{name}</span>
            <span
              aria-hidden="true"
              className="flex h-18 flex-col justify-end overflow-hidden rounded-md bg-muted"
            >
              <span
                className="fill rounded-md bg-day/70 transition-[height,background-color] duration-calm ease-settle group-hover/strip:bg-day"
                style={
                  {
                    height: `${(count / full) * 100}%`,
                    "--at": index,
                  } as CSSProperties
                }
              />
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "mt-1.5 block text-center text-xs tabular-nums",
                date === today
                  ? "font-semibold text-day"
                  : "text-muted-foreground",
                // Every number would be too close to the next one.
                (STRIP_DAYS - 1 - index) % 7 !== 0 && "@max-xl:hidden",
              )}
            >
              {getDayParts(date, today).day}
            </span>
          </>
        );
        return (
          <li
            key={date}
            data-weekday={getWeekday(date)}
            title={name}
            className={cn("min-w-0 flex-1", index < 14 && "max-sm:hidden")}
          >
            {listed.has(date) ? (
              <a
                href={`#${getDayId(date)}`}
                className="group/strip block rounded-md"
              >
                {strip}
              </a>
            ) : (
              strip
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Where a strip leads to. */
export const getDayId = (date: string) => `day-${date}`;
