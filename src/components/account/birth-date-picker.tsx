"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";

import { DatePopoverContent } from "@/components/shared/date-picker";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { FIRST_BIRTH_DATE } from "@/lib/account/birth-date";
import { formatFullDate } from "@/lib/dates/due-date";
import { cn } from "@/lib/utils";

/** Looks like a field, and opens the calendar to pick a date of birth, or none. */
export function BirthDatePicker({
  id,
  value,
  today,
  onChange,
}: {
  id?: string;
  value: string | null;
  /** Unknown until the browser says it, and nothing can be picked before that. */
  today: string | undefined;
  onChange: (date: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const text = value ? formatFullDate(value) : "No date";

  function pick(date: string | null) {
    onChange(date);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        aria-label={`Date of birth: ${text}`}
        render={
          <Button
            variant="outline"
            className={cn(
              "h-10 w-full justify-between px-3 text-[1rem] font-normal md:text-base",
              !value && "text-muted-foreground",
            )}
          />
        }
      >
        {text}
        <CalendarIcon className="text-muted-foreground" />
      </PopoverTrigger>
      {today && (
        <DatePopoverContent
          label="Date of birth"
          value={value}
          today={today}
          range={{ from: FIRST_BIRTH_DATE, until: today }}
          onChange={pick}
          onClear={() => pick(null)}
        />
      )}
    </Popover>
  );
}
