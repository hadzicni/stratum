"use client";

import {
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { flushSync } from "react-dom";
import { ChevronDownIcon, RepeatIcon, SquareKanbanIcon } from "lucide-react";

import { ListIcon } from "@/components/lists/list-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { DatePicker } from "@/components/shared/date-picker";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { RepeatEditor } from "@/components/tasks/repeat-editor";
import { StepsField } from "@/components/tasks/steps-field";
import { TimePicker } from "@/components/tasks/time-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { detailRowClass } from "@/components/ui/detail-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectRow,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectSummary } from "@/db/projects";
import type { List } from "@/db/schema";
import {
  EVERY_WORKDAY,
  getFirstDate,
  getRepeatLabel,
  readRepeat,
  type Repeat,
} from "@/lib/dates/repeat";
import { getWeekday } from "@/lib/dates/week";
import { isInProgress, type Column, type ColumnId } from "@/lib/tasks/board";
import { NO_PRIORITY, PRIORITIES, type Priority } from "@/lib/tasks/priority";
import {
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  type Step,
  type TaskInput,
} from "@/lib/tasks/task-input";
import { cn } from "@/lib/utils";

const COMMON_REPEATS: Repeat[] = [
  "daily",
  EVERY_WORKDAY,
  "weekly",
  "monthly",
  "yearly",
];

/** What a row says as long as nothing is chosen. */
const NONE = "None";

const PRIORITY_ITEMS = PRIORITIES.map(({ priority, short }) => ({
  value: priority,
  label: short,
}));

/** What a task waits for is not one of the fields, but follows them as `moreDetails`. */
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
  const listItems: { value: string | null; label: string }[] = [
    { value: null, label: NONE },
    ...lists.map(({ id, name }) => ({ value: id, label: name })),
  ];

  const project = projects.find(({ id }) => id === values.projectId);
  const projectItems: { value: string | null; label: string }[] = [
    { value: null, label: NONE },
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
    { value: null, label: NONE },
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

  const details = useRef<HTMLDivElement>(null);
  const [showsAll, setShowsAll] = useState(false);
  // What was set stays there after it was taken away, since it has the focus.
  const [initial] = useState({ ...values, hasMoreSet });
  const isRare = (key: "repeat" | "projectId") =>
    !showsAll && !values[key] && !initial[key];

  function showAll() {
    const first =
      details.current!.querySelector<HTMLElement>("[data-rare] button");
    flushSync(() => setShowsAll(true));
    first?.focus();
  }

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
          <div ref={details} role="group" aria-label="Details">
            {column && (
              <Select
                items={columnItems}
                value={column}
                onValueChange={(column) => column && onColumnChange?.(column)}
              >
                <SelectRow
                  icon={<SquareKanbanIcon />}
                  label="Status"
                  isSet={column !== "todo"}
                />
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
              withShortcuts
              label="Date"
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
            <Rare hidden={!showsAll && !values.dueDate}>
              <TimePicker
                value={values.dueTime ?? null}
                weekday={weekday ?? getWeekday(today)}
                onChange={(dueTime) =>
                  onChange({
                    ...values,
                    dueTime,
                    // A time is always one of a day.
                    dueDate: values.dueDate ?? (dueTime ? today : null),
                  })
                }
              />
            </Rare>
            <Rare hidden={isRare("repeat")}>
              <Select
                items={repeatItems}
                value={repeat}
                onValueChange={(value: Repeat | "custom" | null) => {
                  setCustomizing(value === "custom");
                  changeRepeat(
                    value === "custom" ? (repeat ?? "weekly") : value,
                  );
                }}
              >
                <SelectRow
                  icon={<RepeatIcon />}
                  label="Repeat"
                  isSet={repeat !== null}
                />
                <SelectContent finalFocus={() => repeatEvery.current ?? true}>
                  {repeatItems.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {customizing && repeat && values.dueDate && (
                <RepeatEditor
                  repeat={repeat}
                  dueDate={values.dueDate}
                  onChange={changeRepeat}
                  everyRef={repeatEvery}
                />
              )}
            </Rare>
            <Select
              items={PRIORITY_ITEMS}
              value={priority}
              onValueChange={(priority: Priority | null) =>
                onChange({ ...values, priority: priority ?? NO_PRIORITY })
              }
            >
              <SelectRow
                icon={<PriorityMark priority={priority} />}
                label="Priority"
                isSet={priority !== NO_PRIORITY}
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
                <SelectRow
                  icon={
                    <ListIcon
                      icon={lists.find(({ id }) => id === values.listId)?.icon}
                    />
                  }
                  label="List"
                  isSet={values.listId !== null}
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
              <Rare hidden={isRare("projectId")}>
                <Select
                  items={projectItems}
                  value={project?.id ?? null}
                  disabled={projectFixed}
                  onValueChange={(projectId) =>
                    onChange({ ...values, projectId })
                  }
                >
                  <SelectRow
                    icon={<ProjectIcon icon={project?.icon} />}
                    label="Project"
                    isSet={project !== undefined}
                  />
                  <SelectContent>
                    {projectItems.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Rare>
            )}
            {moreDetails && (
              <Rare hidden={!showsAll && !initial.hasMoreSet}>
                {moreDetails}
              </Rare>
            )}
            {!showsAll && (
              <button
                type="button"
                className={cn(
                  detailRowClass,
                  "text-muted-foreground sm:hidden",
                  (!moreDetails || initial.hasMoreSet) &&
                    values.dueDate &&
                    !isRare("repeat") &&
                    (projectItems.length === 1 || !isRare("projectId")) &&
                    "hidden",
                )}
                onClick={showAll}
              >
                <ChevronDownIcon />
                More details
              </button>
            )}
          </div>
          {about}
        </div>
      </div>
    </div>
  );
}

/** A row that a phone leaves out until the user asks for all of them. */
const Rare = ({
  hidden,
  children,
}: {
  hidden: boolean;
  children: ReactNode;
}) => (
  <div
    data-rare={hidden ? "" : undefined}
    className={cn(hidden && "max-sm:hidden")}
  >
    {children}
  </div>
);
