import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronDownIcon, RepeatIcon, SquareKanbanIcon } from "lucide-react";

import { ListIcon } from "@/components/lists/list-icon";
import { ProjectIcon } from "@/components/projects/project-icon";
import { DatePicker } from "@/components/shared/date-picker";
import { PriorityMark } from "@/components/tasks/priority-mark";
import { RepeatEditor } from "@/components/tasks/repeat-editor";
import { TimePicker } from "@/components/tasks/time-picker";
import { detailRowClass } from "@/components/ui/detail-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectRow,
} from "@/components/ui/select";
import type { ProjectSummary } from "@/db/projects/projects";
import type { List } from "@/db/schema";
import {
  EVERY_WORKDAY,
  getFirstDate,
  getRepeatLabel,
  readRepeat,
  type Repeat,
} from "@/lib/dates/repeat";
import { getWeekday } from "@/lib/dates/week";
import type { Column, ColumnId } from "@/lib/tasks/board";
import { NO_PRIORITY, PRIORITIES, type Priority } from "@/lib/tasks/priority";
import type { TaskInput } from "@/lib/tasks/task-input";
import { getTiming } from "@/lib/motion/motion";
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

/** What a task waits for is not one of the fields, but follows them as `more`. */
export type TaskValues = Omit<TaskInput, "waitsFor">;

/** The details of a task, each a row with a label and a value. */
export function TaskDetails({
  values,
  onChange,
  lists,
  projects,
  projectFixed,
  today,
  columns,
  column,
  onColumnChange,
  more,
  hasMoreSet,
}: {
  values: TaskValues;
  onChange: (values: TaskValues) => void;
  lists: List[];
  projects: ProjectSummary[];
  projectFixed?: boolean;
  today: string;
  columns: Column[];
  column?: ColumnId;
  onColumnChange?: (column: ColumnId) => void;
  /** More rows, which a phone only shows on request. */
  more?: ReactNode;
  hasMoreSet: boolean;
}) {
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

  const details = useRef<HTMLDivElement>(null);
  const [showsAll, setShowsAll] = useState(false);
  // What was set stays there after it was taken away, since it has the focus.
  const [initial] = useState({ ...values, hasMoreSet });
  const isRare = (key: "repeat" | "projectId") =>
    !showsAll && !values[key] && !initial[key];

  function showAll() {
    const first =
      details.current!.querySelector<HTMLElement>("[data-rare] button");
    const rows = [
      ...details.current!.querySelectorAll<HTMLElement>("[data-rare]"),
    ];
    flushSync(() => setShowsAll(true));
    first?.focus();
    const timing = getTiming("calm");
    if (timing) {
      const heights = rows.map((row) => `${row.offsetHeight}px`);
      rows.forEach((row, index) =>
        row.animate(
          {
            height: ["0", heights[index]],
            opacity: [0, 1],
            overflow: ["clip", "clip"],
          },
          timing,
        ),
      );
    }
  }

  const weekday = values.dueDate ? getWeekday(values.dueDate) : null;

  return (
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
            changeRepeat(value === "custom" ? (repeat ?? "weekly") : value);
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
          icon={<PriorityPile priority={priority} />}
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
            onValueChange={(projectId) => onChange({ ...values, projectId })}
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
      {more && <Rare hidden={!showsAll && !initial.hasMoreSet}>{more}</Rare>}
      {!showsAll && (
        <button
          type="button"
          className={cn(
            detailRowClass,
            "text-muted-foreground sm:hidden",
            (!more || initial.hasMoreSet) &&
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
  );
}

/** The mark of the priority, whose layers pile up when it changes, also from the text. */
function PriorityPile({ priority }: { priority: Priority }) {
  const [last, setLast] = useState<{ priority: Priority; from?: Priority }>({
    priority,
  });
  if (last.priority !== priority) {
    setLast({ priority, from: last.priority });
  }
  return <PriorityMark priority={priority} from={last.from} />;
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
