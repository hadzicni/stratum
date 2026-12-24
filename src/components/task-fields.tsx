"use client";

import type { ReactNode, Ref, RefObject } from "react";

import { DatePicker } from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import type { List } from "@/db/schema";
import { REPEAT_LABELS, REPEATS, type Repeat } from "@/lib/repeat";
import { MAX_TITLE_LENGTH, type TaskInput } from "@/lib/task-input";
import { cn } from "@/lib/utils";

const REPEAT_ITEMS: { value: Repeat | null; label: string }[] = [
  { value: null, label: "Does not repeat" },
  ...REPEATS.map((value) => ({ value, label: REPEAT_LABELS[value] })),
];

/** The frame around the fields of a task. */
export const composerClass =
  "overflow-hidden rounded-xl border border-input bg-card shadow-resting transition-[border-color,box-shadow] focus-within:border-ring focus-within:shadow-[0_0_0_1px_var(--ring)]";

type TaskFieldsProps = {
  values: TaskInput;
  onChange: (values: TaskInput) => void;
  lists: List[];
  today: string;
  titleLabel: string;
  titleRef?: Ref<HTMLInputElement>;
  titleClassName?: string;
  placeholder?: string;
  autoFocus?: boolean;
  errorId: string;
  invalid: boolean;
  detailsClassName?: string;
  /** Holds the open calendar and options, so that the focus stays inside. */
  popupContainer?: RefObject<HTMLElement | null>;
  /** Shown after the details, such as a submit button. */
  children?: ReactNode;
};

export function TaskFields({
  values,
  onChange,
  lists,
  today,
  titleLabel,
  titleRef,
  titleClassName,
  placeholder,
  autoFocus,
  errorId,
  invalid,
  detailsClassName,
  popupContainer,
  children,
}: TaskFieldsProps) {
  const listItems: { value: string | null; label: string }[] = [
    { value: null, label: "No list" },
    ...lists.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <>
      <Input
        ref={titleRef}
        className={cn(
          "h-13 rounded-none border-0 bg-transparent px-3.5 font-medium text-ellipsis placeholder:font-normal focus-visible:outline-none",
          titleClassName,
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
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5 px-2 pb-2",
          detailsClassName,
        )}
      >
        <DatePicker
          label="Due date"
          value={values.dueDate}
          today={today}
          onChange={(dueDate) => onChange({ ...values, dueDate })}
          container={popupContainer}
        />
        <Select
          items={REPEAT_ITEMS}
          value={values.repeat}
          onValueChange={(repeat) => onChange({ ...values, repeat })}
        >
          <SelectTrigger aria-label="Repeat" />
          <SelectContent container={popupContainer}>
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
            <SelectTrigger aria-label="List" className="max-w-40" />
            <SelectContent container={popupContainer}>
              {listItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {children}
      </div>
    </>
  );
}
