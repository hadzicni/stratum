"use client";

import { useRef, useState, type ComponentProps } from "react";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
import { FIRST_DAY_OF_WEEK, getWeekday } from "@/lib/week";

// The dates that parseDueDate() accepts.
const FIRST_DAY = new Date(2000, 0, 1);
const LAST_MONTH = new Date(9999, 11);

/** Picks a calendar date (YYYY-MM-DD). */
export function DatePicker({
  label,
  value,
  today,
  onChange,
}: {
  label: string;
  value: string;
  today: string;
  onChange: (date: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const text =
    value === today
      ? "Today"
      : isTomorrow(value, today)
        ? "Tomorrow"
        : formatDueDate(value, today);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`${label}: ${text}`}
        data-weekday={getWeekday(value)}
        render={
          <Button
            variant="ghost"
            size="sm"
            className="bg-day-tint text-day hover:bg-day-line hover:text-day aria-expanded:bg-day-line aria-expanded:text-day"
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
      />
    </Popover>
  );
}

/** The calendar of a popover that picks a date. */
export function DatePopoverContent({
  label,
  value,
  today,
  onChange,
  ...props
}: ComponentProps<typeof DatePicker> &
  Pick<ComponentProps<typeof PopoverContent>, "anchor" | "finalFocus">) {
  const calendar = useRef<HTMLDivElement>(null);
  const selected = toLocalDate(value);

  return (
    <PopoverContent
      label={label}
      initialFocus={() =>
        calendar.current?.querySelector<HTMLElement>(
          "[data-selected-single=true]",
        )
      }
      className="p-2"
      {...props}
    >
      <div ref={calendar}>
        <Calendar
          mode="single"
          required
          selected={selected}
          defaultMonth={selected}
          today={toLocalDate(today)}
          weekStartsOn={FIRST_DAY_OF_WEEK}
          startMonth={FIRST_DAY}
          endMonth={LAST_MONTH}
          disabled={{ before: FIRST_DAY }}
          onSelect={(date) => onChange(fromLocalDate(date))}
        />
      </div>
    </PopoverContent>
  );
}
