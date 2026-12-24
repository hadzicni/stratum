"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { CalendarIcon, CalendarOffIcon } from "lucide-react";
import { enGB } from "react-day-picker/locale/en-GB";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatDueDate,
  fromLocalDate,
  isTomorrow,
  toLocalDate,
} from "@/lib/due-date";
import { cn } from "@/lib/utils";
import { FIRST_DAY_OF_WEEK, getWeekday } from "@/lib/week";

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

/** The calendar, which leaves its room empty in the rare case that it still loads. */
function LazyCalendar(props: ComponentProps<Calendar>) {
  const [Calendar, setCalendar] = useState<Calendar | undefined>(
    () => loadedCalendar,
  );
  const [late] = useState(!Calendar);

  useEffect(() => {
    if (!Calendar) {
      loadCalendar().then(
        (Calendar) => setCalendar(() => Calendar),
        () => {},
      );
    }
  }, [Calendar]);

  return Calendar ? (
    <Calendar {...props} autoFocus={late} />
  ) : (
    <div className="h-72 w-63" />
  );
}

/** Picks a calendar date (YYYY-MM-DD), or none. */
export function DatePicker({
  label,
  value,
  today,
  onChange,
}: {
  label: string;
  value: string | null;
  today: string;
  onChange: (date: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const text =
    value === null
      ? "No date"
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
        render={
          <Button
            variant={value ? "ghost" : "outline"}
            size="sm"
            className={cn(
              value
                ? "bg-day-tint text-day hover:bg-day-line hover:text-day aria-expanded:bg-day-line aria-expanded:text-day"
                : "font-normal text-muted-foreground",
            )}
          />
        }
      >
        <CalendarIcon />
        {text}
      </PopoverTrigger>
      <DatePopoverContent
        label={label}
        value={value}
        today={today}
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
  onChange,
  onClear,
  ...props
}: Pick<ComponentProps<typeof DatePicker>, "label" | "value" | "today"> &
  Pick<ComponentProps<typeof PopoverContent>, "anchor" | "finalFocus"> & {
    /** The first and last date there is, with menus to go far back in it. */
    range?: { from: string; until: string };
    onChange: (date: string) => void;
    /** Offers to have no date. */
    onClear?: () => void;
  }) {
  const calendar = useRef<HTMLDivElement>(null);
  const selected = value ? toLocalDate(value) : undefined;
  const firstDay = range ? toLocalDate(range.from) : FIRST_DAY;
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
      <div ref={calendar}>
        <LazyCalendar
          mode="single"
          // Reads out "Thursday, 24 December 2026".
          locale={enGB}
          required
          selected={selected}
          defaultMonth={selected}
          today={toLocalDate(today)}
          weekStartsOn={FIRST_DAY_OF_WEEK}
          captionLayout={range && "dropdown"}
          reverseYears
          startMonth={firstDay}
          endMonth={lastDay ?? LAST_MONTH}
          disabled={[
            { before: firstDay },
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
