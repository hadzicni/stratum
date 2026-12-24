"use client";

import type { ReactNode, Ref } from "react";

import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { List } from "@/db/schema";
import { REPEAT_LABELS, REPEATS, type Repeat } from "@/lib/repeat";
import { MAX_TITLE_LENGTH, type TaskInput } from "@/lib/task-input";
import { cn } from "@/lib/utils";

/** The frame around the fields of a task. */
export const composerClass =
  "overflow-hidden rounded-xl border border-input bg-card shadow-resting transition-[border-color,box-shadow] focus-within:border-ring focus-within:shadow-[0_0_0_1px_var(--ring)]";

type TaskFieldsProps = {
  values: TaskInput;
  onChange: (values: TaskInput) => void;
  lists: List[];
  titleLabel: string;
  titleRef?: Ref<HTMLInputElement>;
  titleClassName?: string;
  placeholder?: string;
  autoFocus?: boolean;
  errorId: string;
  invalid: boolean;
  detailsClassName?: string;
  /** Shown after the details, such as a submit button. */
  children?: ReactNode;
};

export function TaskFields({
  values,
  onChange,
  lists,
  titleLabel,
  titleRef,
  titleClassName,
  placeholder,
  autoFocus,
  errorId,
  invalid,
  detailsClassName,
  children,
}: TaskFieldsProps) {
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
        <Input
          className="h-8 w-auto px-2.5 md:text-sm"
          type="date"
          aria-label="Due date"
          required
          min="2000-01-01"
          max="9999-12-31"
          value={values.dueDate}
          onChange={(event) =>
            onChange({ ...values, dueDate: event.currentTarget.value })
          }
        />
        <NativeSelect
          aria-label="Repeat"
          value={values.repeat ?? ""}
          onChange={(event) =>
            onChange({
              ...values,
              repeat: (event.currentTarget.value || null) as Repeat | null,
            })
          }
        >
          <NativeSelectOption value="">Does not repeat</NativeSelectOption>
          {REPEATS.map((repeat) => (
            <NativeSelectOption key={repeat} value={repeat}>
              {REPEAT_LABELS[repeat]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {lists.length > 0 && (
          <NativeSelect
            className="max-w-40"
            aria-label="List"
            value={values.listId ?? ""}
            onChange={(event) =>
              onChange({ ...values, listId: event.currentTarget.value || null })
            }
          >
            <NativeSelectOption value="">No list</NativeSelectOption>
            {lists.map((list) => (
              <NativeSelectOption key={list.id} value={list.id}>
                {list.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        {children}
      </div>
    </>
  );
}
