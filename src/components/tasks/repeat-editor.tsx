"use client";

import { useState, type Ref } from "react";
import { CalendarIcon, CalendarRangeIcon } from "lucide-react";

import { useDatePreferences } from "@/components/shared/date-preferences";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  getFirstDate,
  getUnitName,
  MAX_EVERY,
  readRepeat,
  REPEAT_UNITS,
  toRepeat,
  WEEKDAY_NAMES,
  type Repeat,
  type RepeatRule,
} from "@/lib/dates/repeat";
import { getWeekday, getWeekdays } from "@/lib/dates/week";

/** Puts a repetition together: every so many weeks, and on which days. */
export function RepeatEditor({
  repeat,
  dueDate,
  onChange,
  everyRef,
}: {
  repeat: Repeat;
  dueDate: string;
  /** The date changes with it if the task cannot start on the one it has. */
  onChange: (repeat: Repeat, dueDate: string) => void;
  everyRef: Ref<HTMLInputElement>;
}) {
  const { firstDay } = useDatePreferences();
  const rule = readRepeat(repeat);
  const { unit, every, lastDay } = rule;
  // Without any of its own, it is the weekday of the date.
  const weekdays =
    rule.weekdays.length > 0 ? rule.weekdays : [getWeekday(dueDate)];
  // What is typed, also while it is no number yet.
  const [typed, setTyped] = useState<string>();

  function change(changes: Partial<RepeatRule>) {
    const next = { ...rule, ...changes };
    onChange(toRepeat(next), getFirstDate(next, dueDate));
  }

  const unitItems = REPEAT_UNITS.map((value) => ({
    value,
    label: getUnitName(value, every),
  }));
  const dayItems = [
    { value: false, label: `on day ${Number(dueDate.slice(8))}` },
    { value: true, label: "on the last day" },
  ];

  return (
    <div
      role="group"
      aria-label="Repetition"
      className="flex animate-in flex-wrap items-center gap-x-1.5 gap-y-2.5 px-1 pt-1 pb-2.5 text-sm duration-calm fade-in-0"
    >
      <span aria-hidden="true" className="ml-1.5 text-muted-foreground">
        Every
      </span>
      <Input
        ref={everyRef}
        type="number"
        inputMode="numeric"
        aria-label="Repeat every"
        className="h-8 w-11 [appearance:textfield] px-1 text-center tabular-nums md:text-sm [&::-webkit-inner-spin-button]:appearance-none"
        min={1}
        max={MAX_EVERY}
        required
        value={typed ?? every}
        onChange={(event) => {
          const { value, valueAsNumber } = event.currentTarget;
          setTyped(value);
          if (
            Number.isInteger(valueAsNumber) &&
            valueAsNumber >= 1 &&
            valueAsNumber <= MAX_EVERY
          ) {
            change({ every: valueAsNumber });
          }
        }}
        onBlur={() => setTyped(undefined)}
      />
      <Select
        items={unitItems}
        value={unit}
        onValueChange={(unit) =>
          unit && change({ unit, weekdays: [], lastDay: false })
        }
      >
        <SelectTrigger icon={<CalendarRangeIcon />} aria-label="Unit" />
        <SelectContent>
          {unitItems.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {unit === "weekly" && (
        <div role="group" aria-label="Weekdays" className="flex gap-1">
          {getWeekdays(firstDay).map((day) => {
            const pressed = weekdays.includes(day);
            const only = pressed && weekdays.length === 1;
            return (
              <button
                key={day}
                type="button"
                data-weekday={day}
                aria-label={WEEKDAY_NAMES[day]}
                aria-pressed={pressed}
                // There has to be one.
                aria-disabled={only || undefined}
                className="relative grid size-8 place-items-center rounded-full border border-input text-muted-foreground transition-colors select-none after:absolute after:-inset-x-0.5 after:-inset-y-1.5 hover:border-day aria-disabled:cursor-default aria-pressed:border-day/75 aria-pressed:bg-day-tint aria-pressed:font-semibold aria-pressed:text-day"
                onClick={() =>
                  !only &&
                  change({
                    weekdays: pressed
                      ? weekdays.filter((other) => other !== day)
                      : [...weekdays, day],
                  })
                }
              >
                {WEEKDAY_NAMES[day][0]}
              </button>
            );
          })}
        </div>
      )}
      {unit === "monthly" && (
        <Select
          items={dayItems}
          value={lastDay}
          onValueChange={(lastDay) => lastDay !== null && change({ lastDay })}
        >
          <SelectTrigger
            icon={<CalendarIcon />}
            aria-label="Day of the month"
          />
          <SelectContent>
            {dayItems.map(({ value, label }) => (
              <SelectItem key={label} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
