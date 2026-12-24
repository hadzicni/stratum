"use client";

import type { Ref } from "react";
import { ListIcon, RepeatIcon } from "lucide-react";

import { DatePicker } from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { List } from "@/db/schema";
import { REPEAT_LABELS, REPEATS, type Repeat } from "@/lib/repeat";
import {
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  type TaskInput,
} from "@/lib/task-input";
import { cn } from "@/lib/utils";
import { getWeekday } from "@/lib/week";

const REPEAT_ITEMS: { value: Repeat | null; label: string }[] = [
  { value: null, label: "Does not repeat" },
  ...REPEATS.map((value) => ({ value, label: REPEAT_LABELS[value] })),
];

type TaskFieldsProps = {
  values: TaskInput;
  onChange: (values: TaskInput) => void;
  lists: List[];
  today: string;
  titleLabel: string;
  titleRef?: Ref<HTMLInputElement>;
  placeholder?: string;
  autoFocus?: boolean;
  errorId: string;
  invalid: boolean;
  /** Gives the title more weight, where the fields stand on their own. */
  large?: boolean;
};

/** The fields of a task, without a frame around them. */
export function TaskFields({
  values,
  onChange,
  lists,
  today,
  titleLabel,
  titleRef,
  placeholder,
  autoFocus,
  errorId,
  invalid,
  large,
}: TaskFieldsProps) {
  const listItems: { value: string | null; label: string }[] = [
    { value: null, label: "No list" },
    ...lists.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <>
      <div className="relative">
        {large && (
          // Turns into the circle of a task as soon as there is one.
          <span
            aria-hidden="true"
            data-weekday={getWeekday(values.dueDate)}
            className={cn(
              "pointer-events-none absolute top-5.5 left-5 size-5 rounded-full border-[1.5px] border-day/75 transition-colors",
              !values.title.trim() && "border-dashed",
            )}
          />
        )}
        <Input
          ref={titleRef}
          className={cn(
            "rounded-none border-0 bg-transparent text-ellipsis focus-visible:outline-none",
            large
              ? "mt-2 h-12 pr-5 pl-13 text-xl font-semibold tracking-tight md:text-xl"
              : "h-12 px-3.5 font-medium",
          )}
          aria-label={titleLabel}
          aria-describedby={errorId}
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus={autoFocus}
          required
          maxLength={MAX_TITLE_LENGTH}
          value={values.title}
          onChange={(event) =>
            onChange({ ...values, title: event.currentTarget.value })
          }
        />
      </div>
      <Textarea
        className={cn(
          "resize-none rounded-none border-0 bg-transparent pt-0 focus-visible:outline-none",
          large ? "min-h-20 pr-5 pl-13" : "min-h-14 px-3.5",
        )}
        aria-label="Notes"
        placeholder="Notes"
        maxLength={MAX_NOTES_LENGTH}
        value={values.notes}
        onChange={(event) =>
          onChange({ ...values, notes: event.currentTarget.value })
        }
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5",
          large ? "px-5 pt-1 pb-5 sm:pl-13" : "px-3.5 pb-3.5",
        )}
      >
        <DatePicker
          label="Due date"
          value={values.dueDate}
          today={today}
          onChange={(dueDate) => onChange({ ...values, dueDate })}
        />
        <Select
          items={REPEAT_ITEMS}
          value={values.repeat}
          onValueChange={(repeat) => onChange({ ...values, repeat })}
        >
          <SelectTrigger
            icon={<RepeatIcon />}
            aria-label="Repeat"
            className={cn(!values.repeat && "text-muted-foreground")}
          />
          <SelectContent>
            {REPEAT_ITEMS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {lists.length > 0 && (
          <Select
            items={listItems}
            value={values.listId}
            onValueChange={(listId) => onChange({ ...values, listId })}
          >
            <SelectTrigger
              icon={<ListIcon />}
              aria-label="List"
              className={cn(
                "max-w-44",
                !values.listId && "text-muted-foreground",
              )}
            />
            <SelectContent>
              {listItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </>
  );
}
