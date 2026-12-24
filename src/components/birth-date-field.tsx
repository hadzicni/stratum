"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarIcon } from "lucide-react";

import { saveBirthDateAction } from "@/app/account-actions";
import { DatePopoverContent } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { FIRST_BIRTH_DATE, parseBirthDate } from "@/lib/birth-date";
import { useAutosave } from "@/lib/use-autosave";

/** The date of birth of the user, or nothing, typed or picked. It saves itself. */
export function BirthDateField({
  birthDate,
  today,
}: {
  birthDate: string | null;
  today: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [initial] = useState(birthDate ?? "");
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  // What the calendar shows, read from the field when it opens.
  const [shown, setShown] = useState<string | null>(null);
  // What the server has or is about to get. Unknown after a change was dropped.
  const latest = useRef<string | null | undefined>(birthDate);
  const { autosave, status } = useAutosave<string | null>(async (value) => {
    await saveBirthDateAction(value);
    return "saved";
  });

  useEffect(() => {
    // It may have been changed in another tab.
    if (autosave.clean && field.current !== document.activeElement) {
      field.current!.value = birthDate ?? "";
      latest.current = birthDate;
      setInvalid(false);
    }
  }, [autosave, birthDate]);

  /** Saves what is in the field, and returns whether it can be saved. */
  function save({ value, validity }: HTMLInputElement): boolean {
    const date = parseBirthDate(value, today);
    // A date that is only typed in part has no value either.
    if (date === null && (value || validity.badInput)) {
      autosave.resolve(false);
      latest.current = undefined;
      return false;
    }
    if (date !== latest.current) {
      autosave.push(date);
      latest.current = date;
    }
    return true;
  }

  function toggleCalendar(open: boolean) {
    setShown(parseBirthDate(field.current!.value, today));
    setOpen(open);
  }

  function pick(date: string | null) {
    field.current!.value = date ?? "";
    save(field.current!);
    autosave.flush();
    setInvalid(false);
    setOpen(false);
  }

  return (
    <div className="max-w-sm">
      <div className="relative">
        <Input
          ref={field}
          type="date"
          aria-label="Date of birth"
          aria-invalid={invalid}
          autoComplete="bday"
          min={FIRST_BIRTH_DATE}
          max={today}
          defaultValue={initial}
          className="pr-11 [&::-webkit-calendar-picker-indicator]:hidden"
          onChange={({ currentTarget }) => {
            if (save(currentTarget)) {
              setInvalid(false);
            }
          }}
          onBlur={({ currentTarget }) => {
            // Also notices when the last part was deleted, which is not a change.
            setInvalid(!save(currentTarget));
            autosave.flush();
          }}
          onKeyDown={(event) => {
            // These open the calendar of the browser.
            if (
              event.key === " " ||
              event.key === "F4" ||
              (event.altKey && event.key === "ArrowDown")
            ) {
              event.preventDefault();
              toggleCalendar(true);
            }
          }}
        />
        <Popover open={open} onOpenChange={toggleCalendar}>
          <PopoverTrigger
            aria-label="Open calendar"
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-1 right-1"
              />
            }
          >
            <CalendarIcon />
          </PopoverTrigger>
          <DatePopoverContent
            label="Date of birth"
            value={shown}
            today={today}
            range={{ from: FIRST_BIRTH_DATE, until: today }}
            anchor={field}
            onChange={pick}
            onClear={() => pick(null)}
          />
        </Popover>
      </div>
      <p role="alert" className="mt-1.5 text-sm text-destructive empty:hidden">
        {invalid
          ? "Enter a full date from 1900 until today, or none."
          : status === "error" &&
            "The date of birth is not saved yet. Trying again…"}
      </p>
    </div>
  );
}
