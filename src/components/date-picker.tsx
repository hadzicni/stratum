"use client";

import { useRef, useState, type ComponentProps } from "react";
import { CalendarIcon, CalendarOffIcon } from "lucide-react";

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
import { cn } from "@/lib/utils";
import { FIRST_DAY_OF_WEEK, getWeekday } from "@/lib/week";

// The dates that parseDueDate() accepts.
const FIRST_DAY = new Date(2000, 0, 1);
const LAST_MONTH = new Date(9999, 11);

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
  onChange,
  onClear,
  ...props
}: Pick<ComponentProps<typeof DatePicker>, "label" | "value" | "today"> &
  Pick<ComponentProps<typeof PopoverContent>, "anchor" | "finalFocus"> & {
    onChange: (date: string) => void;
    /** Offers to have no date. */
    onClear?: () => void;
  }) {
  const calendar = useRef<HTMLDivElement>(null);
  const selected = value ? toLocalDate(value) : undefined;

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
