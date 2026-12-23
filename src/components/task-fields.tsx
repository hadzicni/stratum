"use client";

import { Input } from "@/components/ui/input";
import { MAX_TITLE_LENGTH } from "@/lib/task-input";

export type TaskValues = { title: string; dueDate: string };

type TaskFieldsProps = {
  values: TaskValues;
  onChange: (values: TaskValues) => void;
  titleLabel: string;
  placeholder?: string;
  autoFocus?: boolean;
  errorId: string;
  invalid: boolean;
};

export function TaskFields({
  values,
  onChange,
  titleLabel,
  placeholder,
  autoFocus,
  errorId,
  invalid,
}: TaskFieldsProps) {
  return (
    <>
      <Input
        className="basis-full sm:flex-1 sm:basis-0"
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
      <Input
        className="w-auto flex-1 sm:flex-none"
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
    </>
  );
}
