"use client";

import type { KeyboardEvent, ReactNode, Ref } from "react";

import { StepsField } from "@/components/tasks/steps-field";
import { TaskDetails, type TaskValues } from "@/components/tasks/task-details";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import { usePasteLimit } from "@/hooks/use-paste-limit";
import { getWeekday } from "@/lib/dates/week";
import { isInProgress, type Column, type ColumnId } from "@/lib/tasks/board";
import {
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  type Step,
} from "@/lib/tasks/task-input";
import { cn } from "@/lib/utils";

type TaskFieldsProps = {
  values: TaskValues;
  onChange: (values: TaskValues) => void;
  lists: List[];
  projects: ProjectSummary[];
  /** Set for a task in the notes of its project, which it always belongs to. */
  projectFixed?: boolean;
  today: string;
  /** The statuses to choose from. */
  columns?: Column[];
  /** The status. A new task has none yet. */
  column?: ColumnId;
  onColumnChange?: (column: ColumnId) => void;
  /** Replaces changing a step that was checked, to save it right away. */
  onStepCheck?: (step: Step, done: boolean) => void;
  titleRef: Ref<HTMLTextAreaElement>;
  errorId: string;
  invalid: boolean;
  /** More rows, which a phone only shows on request. */
  moreDetails?: ReactNode;
  /** Whether one of them is set, so that a phone shows them too. */
  hasMoreSet?: boolean;
  /** What there is to know, below the rows. */
  about?: ReactNode;
  /** Follows the steps. */
  children?: ReactNode;
};

/**
 * The fields of a task: what is written on the left, and its details on the right, each
 * at a place of its own. On a phone, they are below each other.
 */
export function TaskFields({
  values,
  onChange,
  lists,
  projects,
  projectFixed,
  today,
  columns = [],
  column,
  onColumnChange,
  onStepCheck,
  titleRef,
  errorId,
  invalid,
  moreDetails,
  hasMoreSet = false,
  about,
  children,
}: TaskFieldsProps) {
  const steps = values.steps ?? [];
  const checkPaste = usePasteLimit();
  const changeSteps = (steps: Step[]) => onChange({ ...values, steps });

  const weekday = values.dueDate ? getWeekday(values.dueDate) : null;

  function submitWithEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="sm:grid sm:grid-cols-[minmax(0,1fr)_17.5rem]">
      <div
        className={cn(
          "min-w-0 pt-3 pb-5",
          // Where the text starts, next to the circle of a task.
          column ? "[--start:3.25rem]" : "[--start:1.5rem]",
        )}
      >
        <div className="relative">
          {column && (
            <Checkbox
              data-weekday={weekday}
              data-doing={isInProgress(column) ? "" : undefined}
              className="absolute top-3.5 left-5"
              aria-label="Done"
              checked={column === "done"}
              onCheckedChange={(done) =>
                onColumnChange?.(done ? "done" : "todo")
              }
            />
          )}
          <Textarea
            ref={titleRef}
            rows={1}
            className="min-h-12 resize-none rounded-none border-0 bg-transparent py-2.5 pr-5 pl-(--start) text-xl font-semibold tracking-tight focus-visible:outline-none md:text-xl"
            aria-label="Task"
            aria-describedby={errorId}
            aria-invalid={invalid || undefined}
            placeholder="What needs doing?"
            autoComplete="off"
            required
            maxLength={MAX_TITLE_LENGTH}
            onPaste={checkPaste}
            value={values.title}
            onChange={(event) =>
              onChange({
                ...values,
                // Pasted text may have more than one line.
                title: event.currentTarget.value.replace(/\s*\n\s*/g, " "),
              })
            }
            onKeyDown={submitWithEnter}
          />
        </div>
        <Textarea
          className="resize-none rounded-none border-0 bg-transparent pt-0 pr-5 pl-(--start) focus-visible:outline-none"
          aria-label="Notes"
          placeholder="Notes"
          maxLength={MAX_NOTES_LENGTH}
          onPaste={checkPaste}
          value={values.notes}
          onChange={(event) =>
            onChange({ ...values, notes: event.currentTarget.value })
          }
          onKeyDown={(event) => {
            if (event.metaKey || event.ctrlKey) {
              submitWithEnter(event);
            }
          }}
        />
        <StepsField
          steps={steps}
          onChange={changeSteps}
          onCheck={
            onStepCheck ??
            (({ id }, done) =>
              changeSteps(
                steps.map((step) =>
                  step.id === id ? { ...step, done } : step,
                ),
              ))
          }
          weekday={weekday}
        />
        {children}
      </div>
      <div className="min-w-0 border-t p-2.5 sm:border-t-0 sm:border-l sm:p-3">
        <div className="sm:sticky sm:top-3">
          <TaskDetails
            values={values}
            onChange={onChange}
            lists={lists}
            projects={projects}
            projectFixed={projectFixed}
            today={today}
            columns={columns}
            column={column}
            onColumnChange={onColumnChange}
            more={moreDetails}
            hasMoreSet={hasMoreSet}
          />
          {about}
        </div>
      </div>
    </div>
  );
}
