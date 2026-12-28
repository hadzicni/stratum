"use client";

import { useRef, useState, type ReactNode } from "react";
import { ClockIcon, TimerOffIcon } from "lucide-react";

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
import { writeTime } from "@/lib/dates/today";

type Option = { value: string; label: string; name?: string };

const toOptions = (count: number, step = 1): Option[] =>
  Array.from({ length: count }, (_, index) => {
    const value = String(index * step).padStart(2, "0");
    return { value, label: value };
  });
const HOURS = toOptions(24);
const MINUTES = toOptions(12, 5);

/** The hours before noon and those after it, such as "2" with the name "2 PM". */
const [MORNING, AFTERNOON] = [0, 12].map((first) =>
  HOURS.slice(first, first + 12).map(({ value }): Option => {
    const [time, half] = writeTime(`${value}:00`, "12h").split(" ");
    const label = time.split(":")[0];
    return { value, label, name: `${label} ${half}` };
  }),
);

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
  const { clock } = useDatePreferences();
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const [hour, minute] = value?.split(":") ?? [];
  const text = value === null ? "None" : writeTime(value, clock);
  const hours = {
    value: hour,
    onChange: (hour: string) => onChange(`${hour}:${minute ?? "00"}`),
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={`Time: ${text}`} className={detailRowClass}>
        <DetailLabel icon={<ClockIcon />}>Time</DetailLabel>
        <DetailValue isSet={value !== null}>{text}</DetailValue>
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
          {clock === "24h" ? (
            <Choice legend="Hour" name="hour" options={HOURS} {...hours} />
          ) : (
            <>
              <Choice legend="AM" name="hour" options={MORNING} {...hours} />
              <Choice legend="PM" name="hour" options={AFTERNOON} {...hours} />
            </>
          )}
          <Choice
            legend="Minute"
            name="minute"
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
  legend,
  name,
  options,
  value,
  disabled,
  onChange,
  onPick,
}: {
  legend: ReactNode;
  /** The same for all that only one can be chosen of. */
  name: string;
  options: Option[];
  value?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  /** Called after a click, also on what is chosen already. */
  onPick?: () => void;
}) {
  return (
    <fieldset disabled={disabled} className="group/choice">
      <legend className="mb-1 text-sm text-muted-foreground">{legend}</legend>
      <div className="grid grid-cols-6 gap-0.5">
        {options.map(({ value: option, label, name: spoken }) => (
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
              aria-label={spoken}
              className="sr-only"
              onChange={() => onChange(option)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
