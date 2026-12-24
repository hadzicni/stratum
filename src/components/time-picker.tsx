"use client";

import { useRef, useState } from "react";
import { ClockIcon, TimerOffIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const toOptions = (count: number, step = 1) =>
  Array.from({ length: count }, (_, index) =>
    String(index * step).padStart(2, "0"),
  );
const HOURS = toOptions(24);
const MINUTES = toOptions(12, 5);
/** Has the focus as long as there is no time, since most days start around it. */
const FIRST_HOUR = "09";

/** Picks a time such as "14:30", or none. */
export function TimePicker({
  value,
  weekday,
  onChange,
}: {
  value: string | null;
  /** The weekday of its date, which gives it the color. */
  weekday: number;
  onChange: (time: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const [hour, minute] = value?.split(":") ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`Time: ${value ?? "None"}`}
        data-weekday={value ? weekday : undefined}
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
        <ClockIcon />
        {value ?? "Time"}
      </PopoverTrigger>
      <PopoverContent
        label="Time"
        initialFocus={() =>
          content.current?.querySelector<HTMLElement>(
            `[value="${hour ?? FIRST_HOUR}"]`,
          )
        }
        className="p-3"
      >
        <div
          ref={content}
          data-weekday={weekday}
          className="w-60 space-y-3"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              event.target instanceof HTMLInputElement
            ) {
              event.preventDefault();
              setOpen(false);
            }
          }}
        >
          <Choice
            name="Hour"
            options={HOURS}
            value={hour}
            onChange={(hour) => onChange(`${hour}:${minute ?? "00"}`)}
          />
          <Choice
            name="Minute"
            options={MINUTES}
            value={minute}
            // There is no minute without an hour.
            disabled={!hour}
            onChange={(minute) => onChange(`${hour}:${minute}`)}
            // The last thing to choose.
            onPick={() => setOpen(false)}
          />
        </div>
        {value && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full text-muted-foreground"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
          >
            <TimerOffIcon />
            No time
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Numbers next to each other. Radio buttons, so that the arrow keys work. */
function Choice({
  name,
  options,
  value,
  disabled,
  onChange,
  onPick,
}: {
  name: string;
  options: string[];
  value?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  /** Called after a click, also on what is chosen already. */
  onPick?: () => void;
}) {
  return (
    <fieldset disabled={disabled} className="group/choice">
      <legend className="mb-1 text-sm text-muted-foreground">{name}</legend>
      <div className="grid grid-cols-6 gap-0.5">
        {options.map((option) => (
          <label
            key={option}
            className="relative grid h-8 place-items-center rounded-md text-sm tabular-nums transition-colors select-none group-disabled/choice:text-muted-foreground hover:bg-accent has-checked:bg-day-tint has-checked:font-semibold has-checked:text-day has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-coarse:h-9"
            onClick={(event) => {
              // The arrow keys also click, but on the button itself, and go on.
              if (!(event.target instanceof HTMLInputElement)) {
                event.preventDefault();
                if (!disabled) {
                  event.currentTarget.querySelector("input")!.focus();
                  onChange(option);
                  onPick?.();
                }
              }
            }}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              className="sr-only"
              onChange={() => onChange(option)}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
