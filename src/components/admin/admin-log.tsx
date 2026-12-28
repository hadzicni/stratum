import { DayTag } from "@/components/shared/day-tag";
import type { LogEntry } from "@/db/admin/admin-log";
import { describeAction } from "@/lib/admin/admin-actions";
import { formatShortDate } from "@/lib/dates/due-date";
import { formatTime, toDateString, type Clock } from "@/lib/dates/today";

/** What admins did, each with when that was. */
export function AdminLog({
  entries,
  today,
  timeZone,
  clock,
}: {
  entries: LogEntry[];
  today: string;
  timeZone: string;
  clock: Clock;
}) {
  return (
    <ul aria-label="Admin log" className="divide-y">
      {entries.map((entry) => {
        const date = toDateString(entry.at, timeZone);
        return (
          <li
            key={entry.id}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5 first:pt-0"
          >
            <span className="min-w-0 wrap-anywhere">
              {describeAction(entry)}
            </span>
            <span className="text-sm whitespace-nowrap text-muted-foreground">
              <DayTag date={date}>
                {date === today ? "Today" : formatShortDate(date, today)}
              </DayTag>{" "}
              {formatTime(entry.at, timeZone, clock)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
