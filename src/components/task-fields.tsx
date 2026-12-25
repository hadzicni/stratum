"use client";

import {
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { ListChecksIcon, RepeatIcon, SquareKanbanIcon } from "lucide-react";

import { DatePicker } from "@/components/date-picker";
import { ListIcon } from "@/components/list-icon";
import { PriorityMark } from "@/components/priority-mark";
import { ProjectIcon } from "@/components/project-icon";
import { RepeatEditor } from "@/components/repeat-editor";
import { createStep, StepsField } from "@/components/steps-field";
import { TimePicker } from "@/components/time-picker";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectSummary } from "@/db/projects";
import type { List } from "@/db/schema";
import { isInProgress, type Column, type ColumnId } from "@/lib/board";
import { NO_PRIORITY, PRIORITIES, type Priority } from "@/lib/priority";
import {
  EVERY_WORKDAY,
  getFirstDate,
  getRepeatLabel,
  readRepeat,
  type Repeat,
} from "@/lib/repeat";
import {
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  type Step,
  type TaskInput,
} from "@/lib/task-input";
import { cn } from "@/lib/utils";
import { getWeekday } from "@/lib/week";

const COMMON_REPEATS: Repeat[] = [
  "daily",
  EVERY_WORKDAY,
  "weekly",
  "monthly",
  "yearly",
];

const PRIORITY_ITEMS = PRIORITIES.map(({ priority, label }) => ({
  value: priority,
  label,
}));

/** What a task waits for is not one of the fields, but follows them as `children`. */
type TaskValues = Omit<TaskInput, "waitsFor">;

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
  /** Follows the other buttons. */
  children?: ReactNode;
};

/** The fields of a task, without a frame around them. */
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
  children,
}: TaskFieldsProps) {
  const listItems: { value: string | null; label: string }[] = [
    { value: null, label: "No list" },
    ...lists.map(({ id, name }) => ({ value: id, label: name })),
  ];

  const project = projects.find(({ id }) => id === values.projectId);
  const projectItems: { value: string | null; label: string }[] = [
    { value: null, label: "No project" },
    ...projects
      .filter((other) => !other.completedAt || other === project)
      .map(({ id, name }) => ({ value: id, label: name })),
  ];

  const columnItems = columns.map(({ id, title }) => ({
    value: id,
    label: title,
  }));

  const { repeat, priority = NO_PRIORITY } = values;
  const repeatItems: { value: Repeat | "custom" | null; label: string }[] = [
    { value: null, label: "Does not repeat" },
    ...COMMON_REPEATS.map((value) => ({ value, label: getRepeatLabel(value) })),
    ...(repeat && !COMMON_REPEATS.includes(repeat)
      ? [{ value: repeat, label: getRepeatLabel(repeat) }]
      : []),
    { value: "custom", label: "Custom…" },
  ];
  const [customizing, setCustomizing] = useState(false);
  const repeatEvery = useRef<HTMLInputElement>(null);

  function changeRepeat(repeat: Repeat | null, date = values.dueDate) {
    onChange({
      ...values,
      repeat,
      dueDate: repeat ? getFirstDate(readRepeat(repeat), date ?? today) : date,
    });
  }

  const steps = values.steps ?? [];
  const changeSteps = (steps: Step[]) => onChange({ ...values, steps });
  const startSteps = useRef<HTMLButtonElement>(null);
  const weekday = values.dueDate ? getWeekday(values.dueDate) : null;

  function submitWithEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <>
      <div className="relative pt-2">
        {column ? (
          <Checkbox
            data-weekday={weekday}
            data-doing={isInProgress(column) ? "" : undefined}
            className="absolute top-5.5 left-5"
            aria-label="Done"
            checked={column === "done"}
            onCheckedChange={(done) => onColumnChange?.(done ? "done" : "todo")}
          />
        ) : (
          // Turns into the circle of a task as soon as there is one.
          <span
            aria-hidden="true"
            data-weekday={weekday}
            className={cn(
              "pointer-events-none absolute top-5.5 left-5 size-5 rounded-full border-[1.5px] border-day/75 transition-colors",
              !values.title.trim() && "border-dashed",
            )}
          />
        )}
        <Textarea
          ref={titleRef}
          rows={1}
          className="min-h-12 resize-none rounded-none border-0 bg-transparent py-2.5 pr-5 pl-13 text-xl font-semibold tracking-tight focus-visible:outline-none md:text-xl"
          aria-label="Task"
          aria-describedby={errorId}
          aria-invalid={invalid || undefined}
          placeholder="What needs doing?"
          autoComplete="off"
          required
          maxLength={MAX_TITLE_LENGTH}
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
        className={cn(
          "resize-none rounded-none border-0 bg-transparent pt-0 pr-5 pl-13 focus-visible:outline-none",
          // They follow right below it.
          steps.length > 0 && "min-h-0",
        )}
        aria-label="Notes"
        placeholder="Notes"
        maxLength={MAX_NOTES_LENGTH}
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
              steps.map((step) => (step.id === id ? { ...step, done } : step)),
            ))
        }
        weekday={weekday}
        startRef={startSteps}
      />
      <div className="flex flex-wrap items-center gap-1.5 px-5 pt-1 pb-5 sm:pl-13">
        {column && (
          <Select
            items={columnItems}
            value={column}
            onValueChange={(column) => column && onColumnChange?.(column)}
          >
            <SelectTrigger icon={<SquareKanbanIcon />} aria-label="Status" />
            <SelectContent>
              {columnItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <DatePicker
          label="Due date"
          value={values.dueDate}
          today={today}
          onChange={(dueDate) =>
            onChange({
              ...values,
              dueDate,
              // Without a date there is no time, and nothing to repeat.
              ...(!dueDate && { dueTime: null, repeat: null }),
            })
          }
        />
        {weekday !== null && (
          <TimePicker
            value={values.dueTime ?? null}
            weekday={weekday}
            onChange={(dueTime) => onChange({ ...values, dueTime })}
          />
        )}
        <Select
          items={repeatItems}
          value={repeat}
          onValueChange={(value: Repeat | "custom" | null) => {
            setCustomizing(value === "custom");
            changeRepeat(value === "custom" ? (repeat ?? "weekly") : value);
          }}
        >
          <SelectTrigger
            icon={<RepeatIcon />}
            aria-label="Repeat"
            className={cn(!repeat && "text-muted-foreground")}
          />
          <SelectContent finalFocus={() => repeatEvery.current ?? true}>
            {repeatItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={PRIORITY_ITEMS}
          value={priority}
          onValueChange={(priority: Priority | null) =>
            onChange({ ...values, priority: priority ?? NO_PRIORITY })
          }
        >
          <SelectTrigger
            icon={<PriorityMark priority={priority} />}
            aria-label="Priority"
            className={cn(!priority && "text-muted-foreground")}
          />
          <SelectContent>
            {PRIORITY_ITEMS.map(({ value, label }) => (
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
              icon={
                <ListIcon
                  icon={lists.find(({ id }) => id === values.listId)?.icon}
                />
              }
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
        {projectItems.length > 1 && (
          <Select
            items={projectItems}
            value={project?.id ?? null}
            disabled={projectFixed}
            onValueChange={(projectId) => onChange({ ...values, projectId })}
          >
            <SelectTrigger
              icon={<ProjectIcon icon={project?.icon} />}
              aria-label="Project"
              className={cn("max-w-44", !project && "text-muted-foreground")}
            />
            <SelectContent>
              {projectItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {steps.length === 0 && (
          <button
            ref={startSteps}
            type="button"
            className="flex h-8 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-sm text-muted-foreground transition-colors select-none hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_25%)] [&_svg]:size-3.5"
            onClick={() => changeSteps([createStep()])}
          >
            <ListChecksIcon />
            Steps
          </button>
        )}
        {children}
        {customizing && repeat && values.dueDate && (
          <RepeatEditor
            repeat={repeat}
            dueDate={values.dueDate}
            onChange={changeRepeat}
            everyRef={repeatEvery}
          />
        )}
      </div>
    </>
  );
}
