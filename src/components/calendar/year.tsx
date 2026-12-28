"use client";

import {
  useRef,
  useState,
  ViewTransition,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { CalendarSwitch } from "@/components/calendar/calendar-switch";
import { Count } from "@/components/shared/count";
import { useDatePreferences } from "@/components/shared/date-preferences";
import {
  viewHeadClass,
  viewSummaryClass,
  ViewTools,
} from "@/components/shared/view-head";
import { ViewLink } from "@/components/shared/view-link";
import { buttonVariants } from "@/components/ui/button";
import { formatLongDate, getDayParts } from "@/lib/dates/due-date";
import { getMonthHref, getMonthTitle } from "@/lib/dates/month";
import { getDayHref, getWeekday } from "@/lib/dates/week";
import {
  addYears,
  getNextDay,
  getYearHref,
  getYearMonths,
  type DayCounts,
} from "@/lib/dates/year";
import { cn } from "@/lib/utils";

const EARLIER_YEAR = "earlier-year";
const LATER_YEAR = "later-year";

/** Two months come in together. */
const getStripClasses = (index: number) => ({
  [EARLIER_YEAR]: `strip earlier strip-${5 - Math.floor(index / 2)}`,
  [LATER_YEAR]: `strip later strip-${Math.floor(index / 2)}`,
  default: "none",
});

/** Up to here, a layer fills in equal steps, so that a quiet year looks quiet. */
const FULL_AT_LEAST = 6;

const NOTHING: DayCounts = { open: 0, done: 0 };

/** Every day of a year as a thin layer, filled by how many tasks it has. */
export function Year({
  year,
  counts,
  today,
}: {
  year: string;
  /** Without the days that have no tasks. */
  counts: Map<string, DayCounts>;
  today: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  // Tab leads to one day, and the arrow keys to the others.
  const [picked, setPicked] = useState<string>();
  const isCurrentYear = today.startsWith(year);
  const activeDate =
    [picked, today].find((day) => day?.startsWith(year)) ?? `${year}-01-01`;
  const all = [...counts.values()];
  const open = all.reduce((sum, { open }) => sum + open, 0);
  const done = all.reduce((sum, { done }) => sum + done, 0);
  const full = Math.max(
    FULL_AT_LEAST,
    ...all.map(({ open, done }) => open + done),
  );

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const date = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-date]",
    )?.dataset.date;
    if (
      !date ||
      !event.key.startsWith("Arrow") ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }
    // The view stays where it is at the end of the year.
    event.preventDefault();
    const next = getNextDay(date, event.key);
    if (next) {
      setPicked(next);
      root
        .current!.querySelector<HTMLElement>(`[data-date="${next}"] > a`)
        ?.focus();
    }
  }

  const calendar = { current: "year", date: activeDate, today } as const;

  return (
    <>
      <header className={viewHeadClass}>
        <div className="mr-auto min-w-0">
          <h1 className="truncate font-title text-title max-sm:text-2xl">
            {year}
          </h1>
          <p className={viewSummaryClass}>
            {open + done === 0 ? (
              "Nothing planned"
            ) : (
              <>
                <Part className="mr-1.5 inline-block h-2 w-3 border-current" />
                <Count value={open} /> open
                <Part
                  done
                  className="mr-1.5 ml-3 inline-block h-2 w-3 bg-current"
                />
                <Count value={done} /> done
              </>
            )}
          </p>
        </div>
        <ViewTools>
          {!isCurrentYear && (
            <Link
              href="/year"
              transitionTypes={[today < year ? EARLIER_YEAR : LATER_YEAR]}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "max-sm:hidden",
              )}
            >
              Today
            </Link>
          )}
          <div className="flex">
            <Link
              href={getYearHref(addYears(year, -1), today)}
              transitionTypes={[EARLIER_YEAR]}
              aria-label="Previous year"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <ChevronLeftIcon />
            </Link>
            <Link
              href={getYearHref(addYears(year, 1), today)}
              transitionTypes={[LATER_YEAR]}
              aria-label="Next year"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <ChevronRightIcon />
            </Link>
          </div>
          <CalendarSwitch {...calendar} place="head" />
        </ViewTools>
      </header>
      <CalendarSwitch {...calendar} place="row" />
      <div
        ref={root}
        className="grid grid-cols-6 gap-x-0.75 gap-y-5 sm:grid-cols-12 lg:min-h-0 lg:flex-1 lg:gap-x-1.5"
        onKeyDown={handleKeyDown}
      >
        {getYearMonths(year).map(({ month, days }, index) => (
          <ViewTransition
            key={month}
            default="none"
            enter={getStripClasses(index)}
            exit={getStripClasses(index)}
          >
            <section
              aria-label={getMonthTitle(month)}
              className="flex min-w-0 flex-col"
            >
              <h2 className="mb-1.5 text-xs font-semibold text-muted-foreground lg:text-sm">
                <ViewLink
                  href={getMonthHref(month, today)}
                  className="rounded-sm px-1 hover:text-foreground"
                >
                  <span className="sr-only">Open </span>
                  {getDayParts(days[0], today).rest.slice(5, 8)}
                </ViewLink>
              </h2>
              {/* The same days of all months are at the same height. */}
              <ol className="grid flex-1 grid-rows-[repeat(31,minmax(1.5rem,1fr))] gap-px sm:grid-rows-[repeat(31,minmax(1.125rem,1fr))] lg:grid-rows-[repeat(31,minmax(1rem,1fr))]">
                {days.map((date) => (
                  <YearDay
                    key={date}
                    date={date}
                    counts={counts.get(date) ?? NOTHING}
                    full={full}
                    isToday={date === today}
                    active={date === activeDate}
                    today={today}
                  />
                ))}
              </ol>
            </section>
          </ViewTransition>
        ))}
      </div>
    </>
  );
}

/** What is open is an outline and what is done is filled, like the circles of tasks. */
const Part = ({
  done,
  className,
  style,
}: {
  done?: boolean;
  className?: string;
  style?: CSSProperties;
}) => (
  <span
    aria-hidden="true"
    className={cn(
      "rounded-[2px] sm:rounded-[3px]",
      !done && "border sm:border-[1.5px]",
      className,
    )}
    style={style}
  />
);

/** Leads to the day in its week. */
function YearDay({
  date,
  counts: { open, done },
  full,
  isToday,
  active,
  today,
}: {
  date: string;
  counts: DayCounts;
  /** How many tasks fill the layer. */
  full: number;
  isToday: boolean;
  active: boolean;
  today: string;
}) {
  const { firstDay } = useDatePreferences();
  const weekday = getWeekday(date);
  const name = [
    isToday && "Today",
    formatLongDate(date),
    open > 0 && `${open} open`,
    done > 0 && `${done} done`,
  ]
    .filter(Boolean)
    .join(", ");
  const toWidth = (count: number) => ({ width: `${(count / full) * 100}%` });
  return (
    <li data-date={date} data-weekday={weekday} className="group/day min-w-0">
      <ViewLink
        href={getDayHref(date, today)}
        title={name}
        aria-label={name}
        aria-current={isToday ? "date" : undefined}
        tabIndex={active ? undefined : -1}
        className={cn(
          "group/layer flex h-full items-center gap-0.5 px-1 transition-colors group-first/day:rounded-t-lg group-last/day:rounded-b-lg focus-visible:-outline-offset-2 lg:gap-1",
          isToday
            ? "bg-day-solid text-white focus-visible:outline-white"
            : "bg-day-pale text-day hover:bg-day-line",
        )}
      >
        <span
          className={cn(
            "w-3.5 shrink-0 text-[0.6875rem] leading-none tabular-nums lg:w-4 lg:text-xs lg:leading-none",
            isToday
              ? "font-semibold"
              : weekday !== firstDay &&
                  "opacity-0 group-hover/layer:opacity-100 group-focus-visible/layer:opacity-100",
          )}
        >
          {Number(date.slice(8))}
        </span>
        <span className="flex h-2 min-w-0 flex-1 gap-px">
          {done > 0 && (
            <Part
              done
              className={isToday ? "bg-white" : "bg-day/70"}
              style={toWidth(done)}
            />
          )}
          {open > 0 && (
            <Part className="border-current" style={toWidth(open)} />
          )}
        </span>
      </ViewLink>
    </li>
  );
}
