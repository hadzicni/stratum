"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { CalendarIcon, CalendarOffIcon } from "lucide-react";
import { enGB } from "react-day-picker/locale/en-GB";

import { useDatePreferences } from "@/components/shared/date-preferences";
import { Button } from "@/components/ui/button";
import {
  DetailLabel,
  detailRowClass,
  DetailValue,
} from "@/components/ui/detail-row";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatDueDate,
  formatLongDate,
  fromLocalDate,
  isTomorrow,
  toLocalDate,
} from "@/lib/dates/due-date";
import { addDays, getNextMonday, getWeekday } from "@/lib/dates/week";
import { getTiming } from "@/lib/motion/motion";
import { cn } from "@/lib/utils";

// The dates that parseDueDate() accepts.
const FIRST_DAY = new Date(2000, 0, 1);
const LAST_MONTH = new Date(9999, 11);

type Calendar = (typeof import("@/components/ui/calendar"))["Calendar"];
let loadedCalendar: Calendar | undefined;
let loading: Promise<Calendar> | undefined;

function loadCalendar(): Promise<Calendar> {
  loading ??= import("@/components/ui/calendar").then(
    ({ Calendar }) => (loadedCalendar = Calendar),
  );
  // Tried again the next time, for example after being offline.
  loading.catch(() => (loading = undefined));
  return loading;
}

/** Lets the days of another month come in from its side, once they are there. */
function slideDays(calendar: HTMLElement, side: 1 | -1) {
  const timing = getTiming("calm");
  if (timing) {
    requestAnimationFrame(() =>
      calendar
        .querySelector("tbody")
        ?.animate(
          { opacity: [0, 1], translate: [`${side}rem 0`, "0 0"] },
          timing,
        ),
    );
  }
}

/** The calendar, which leaves its room empty in the rare case that it still loads. */
function LazyCalendar(props: ComponentProps<Calendar>) {
  const [Calendar, setCalendar] = useState<Calendar | undefined>(
    () => loadedCalendar,
  );
  const [late] = useState(!Calendar);
  const calendar = useRef<HTMLDivElement>(null);
  const month = useRef(props.defaultMonth ?? props.today ?? new Date());

  useEffect(() => {
    if (!Calendar) {
      loadCalendar().then(
        (Calendar) => setCalendar(() => Calendar),
        () => {},
      );
    }
  }, [Calendar]);

  return Calendar ? (
    <div ref={calendar}>
      <Calendar
        {...props}
        autoFocus={late}
        onMonthChange={(next) => {
          slideDays(calendar.current!, next > month.current ? 1 : -1);
          month.current = next;
        }}
      />
    </div>
  ) : (
    <div className="h-72 w-63" />
  );
}

/** Picks a calendar date (YYYY-MM-DD), or none. */
export function DatePicker({
  label,
  value,
  today,
  withShortcuts,
  onChange,
}: {
  label: string;
  value: string | null;
  today: string;
  /** Offers the days that are picked the most above the calendar. */
  withShortcuts?: boolean;
  onChange: (date: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const text =
    value === null
      ? "None"
      : value === today
        ? "Today"
        : isTomorrow(value, today)
          ? "Tomorrow"
          : formatDueDate(value, today);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`${label}: ${text}`}
        data-weekday={value && getWeekday(value)}
        className={detailRowClass}
      >
        <DetailLabel icon={<CalendarIcon />}>{label}</DetailLabel>
        <DetailValue
          isSet={value !== null}
          className={cn(
            value && "-mr-1 rounded-sm bg-day-tint px-1.5 py-0.5 text-day",
          )}
        >
          {text}
        </DetailValue>
      </PopoverTrigger>
      <DatePopoverContent
        label={label}
        value={value}
        today={today}
        withShortcuts={withShortcuts}
        onChange={(date) => {
          onChange(date);
          setOpen(false);
        }}
        onClear={() => {
          onChange(null);
          setOpen(false);
        }}
      />
    </Popover>
  );
}

/** The calendar of a popover that picks a date. */
export function DatePopoverContent({
  label,
  value,
  today,
  range,
  withShortcuts = false,
  onChange,
  onClear,
  ...props
}: Pick<ComponentProps<typeof DatePicker>, "label" | "value" | "today"> &
  Pick<ComponentProps<typeof PopoverContent>, "anchor" | "finalFocus"> & {
    /** The first and last date there is, with menus to go far back in it. */
    range?: { from: string; until: string };
    /** Offers the days that are picked the most above the calendar. */
    withShortcuts?: boolean;
    onChange: (date: string) => void;
    /** Offers to have no date. */
    onClear?: () => void;
  }) {
  const { firstDay } = useDatePreferences();
  const calendar = useRef<HTMLDivElement>(null);
  const selected = value ? toLocalDate(value) : undefined;
  const earliest = range ? toLocalDate(range.from) : FIRST_DAY;
  const lastDay = range && toLocalDate(range.until);

  // It is not part of the page, but there before anyone opens it.
  useEffect(() => {
    loadCalendar().catch(() => {});
  }, []);

  return (
    <PopoverContent
      label={label}
      initialFocus={() =>
        // The selected day, or today.
        calendar.current?.querySelector<HTMLElement>("[data-day][tabindex='0']")
      }
      className="p-2"
      {...props}
    >
      {withShortcuts && (
        <div className="mb-2 flex gap-1 border-b pb-2">
          {[
            { label: "Today", date: today },
            { label: "Tomorrow", date: addDays(today, 1) },
            { label: "Monday", date: getNextMonday(today) },
          ].map(({ label, date }) => (
            <Button
              key={date}
              variant="ghost"
              size="sm"
              data-weekday={getWeekday(date)}
              aria-label={`${label}, ${formatLongDate(date)}`}
              className="flex-1 bg-day-tint px-1 text-day hover:bg-day-line hover:text-day pointer-coarse:h-10"
              onClick={() => onChange(date)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      <div ref={calendar}>
        <LazyCalendar
          mode="single"
          // Reads out "Thursday, 24 December 2026".
          locale={enGB}
          required
          selected={selected}
          defaultMonth={selected}
          today={toLocalDate(today)}
          weekStartsOn={firstDay}
          captionLayout={range && "dropdown"}
          reverseYears
          startMonth={earliest}
          endMonth={lastDay ?? LAST_MONTH}
          disabled={[
            { before: earliest },
            ...(lastDay ? [{ after: lastDay }] : []),
          ]}
          onSelect={(date) => onChange(fromLocalDate(date))}
        />
      </div>
      {value && onClear && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 w-full text-muted-foreground"
          onClick={onClear}
        >
          <CalendarOffIcon />
          No date
        </Button>
      )}
    </PopoverContent>
  );
}
