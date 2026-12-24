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
import { getFirstDayOfWeek } from "@/lib/first-day-of-week";

// The dates that parseDueDate() accepts.
const FIRST_DAY = new Date(2000, 0, 1);
const LAST_MONTH = new Date(9999, 11);

/** Picks a calendar date (YYYY-MM-DD). */
export function DatePicker({
  label,
  value,
  today,
  onChange,
  container,
}: {
  label: string;
  value: string;
  today: string;
  onChange: (date: string) => void;
} & Pick<ComponentProps<typeof PopoverContent>, "container">) {
  const [open, setOpen] = useState(false);
  const calendar = useRef<HTMLDivElement>(null);
  const selected = toLocalDate(value);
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
        render={
          <Button
            variant="outline"
            size="sm"
            className="font-normal text-foreground hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_25%)] hover:bg-card hover:text-foreground data-popup-open:border-ring"
          />
        }
      >
        <CalendarIcon className="text-muted-foreground" />
        {text}
      </PopoverTrigger>
      <PopoverContent
        label={label}
        container={container}
        initialFocus={() =>
          calendar.current?.querySelector<HTMLElement>(
            "[data-selected-single=true]",
          )
        }
        className="p-2"
      >
        <div ref={calendar}>
          <Calendar
            mode="single"
            required
            selected={selected}
            defaultMonth={selected}
            today={toLocalDate(today)}
            weekStartsOn={getFirstDayOfWeek(navigator.language)}
            startMonth={FIRST_DAY}
            endMonth={LAST_MONTH}
            disabled={{ before: FIRST_DAY }}
            onSelect={(date) => {
              onChange(fromLocalDate(date));
              setOpen(false);
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
