"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { GripVerticalIcon, PlusIcon, XIcon } from "lucide-react";

import { Glide } from "@/components/shared/glide";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { usePasteLimit } from "@/hooks/use-paste-limit";
import { getDropIndex, startDrag } from "@/lib/motion/drag";
import { moveBefore } from "@/lib/tasks/board";
import { insertLines, splitLines } from "@/lib/tasks/steps";
import { MAX_STEPS, MAX_TITLE_LENGTH, type Step } from "@/lib/tasks/task-input";
import { cn } from "@/lib/utils";

type Focus = { id: string; at: number };

export const createStep = (): Step => ({
  id: crypto.randomUUID(),
  title: "",
  done: false,
});

/** The steps of a task: Enter adds the next one, and Backspace removes an empty one. */
export function StepsField({
  steps,
  onChange,
  onCheck,
  weekday,
}: {
  steps: Step[];
  onChange: (steps: Step[]) => void;
  onCheck: (step: Step, done: boolean) => void;
  weekday: number | null;
}) {
  const list = useRef<HTMLUListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focus = useRef<Focus | "add">(undefined);
  const lastCount = useRef(steps.length);
  const checkPaste = usePasteLimit();
  const [drag, setDrag] = useState<{ id: string; beforeId?: string | null }>();
  // What a screen reader says after a step was moved with the keyboard.
  const [moved, setMoved] = useState("");
  /** How many of the lines that were pasted last had no room. */
  const [leftOut, setLeftOut] = useState(0);
  const shown =
    drag?.beforeId === undefined
      ? steps
      : moveBefore(steps, drag.id, drag.beforeId);

  const getField = (id: string) =>
    list.current?.querySelector<HTMLTextAreaElement>(
      `[data-step-id="${id}"] textarea`,
    );

  // The focus follows what was added, moved or removed.
  useEffect(() => {
    const before = lastCount.current;
    lastCount.current = steps.length;
    const to = focus.current;
    focus.current = undefined;
    if (to === "add" || (before > 0 && steps.length === 0)) {
      addButton.current?.focus();
    } else if (to) {
      const field = getField(to.id);
      field?.focus();
      field?.setSelectionRange(to.at, to.at);
      field?.scrollIntoView({ block: "nearest" });
    }
  }, [steps]);

  function add() {
    const step = createStep();
    focus.current = { id: step.id, at: 0 };
    onChange([...steps, step]);
  }

  function remove(id: string) {
    const index = steps.findIndex((step) => step.id === id);
    const next = steps[index - 1] ?? steps[index + 1];
    focus.current = next ? { id: next.id, at: next.title.length } : undefined;
    onChange(steps.filter((step) => step.id !== id));
  }

  function insert(step: Step, field: HTMLTextAreaElement, lines: string[]) {
    const { selectionStart: start, selectionEnd: end } = field;
    setLeftOut(Math.max(steps.length + lines.length - 1 - MAX_STEPS, 0));
    const next = insertLines(
      steps,
      step.id,
      { start, end },
      lines,
      () => createStep().id,
    );
    const last =
      next[
        next.findIndex(({ id }) => id === step.id) +
          Math.min(lines.length - 1, next.length - steps.length)
      ];
    focus.current = {
      id: last.id,
      at: last.title.length - (step.title.length - end),
    };
    onChange(next);
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
    step: Step,
  ) {
    const field = event.currentTarget;
    const index = steps.indexOf(step);
    const { key } = event;
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (key === "Enter" && (event.metaKey || event.ctrlKey)) {
      field.form?.requestSubmit();
    } else if (key === "Enter") {
      if (step.title.trim()) {
        // Without room for another one, splitting the text would lose a part of it.
        if (steps.length < MAX_STEPS) {
          insert(step, field, ["", ""]);
        }
      } else {
        // Nothing more to add.
        remove(step.id);
        focus.current = "add";
      }
    } else if (key === "Backspace" && !step.title) {
      remove(step.id);
    } else if ((key === "ArrowUp" || key === "ArrowDown") && event.altKey) {
      const before =
        key === "ArrowUp" ? steps[index - 1] : (steps[index + 2] ?? null);
      if (before !== undefined && (key === "ArrowUp" || steps[index + 1])) {
        focus.current = { id: step.id, at: field.selectionStart };
        onChange(moveBefore(steps, step.id, before?.id ?? null));
        const place = index + (key === "ArrowUp" ? 0 : 2);
        setMoved(`Moved to ${place} of ${steps.length}`);
      }
    } else if (key === "ArrowUp" && field.selectionStart === 0) {
      const above = steps[index - 1];
      if (!above) {
        return;
      }
      getField(above.id)?.focus();
    } else if (
      key === "ArrowDown" &&
      field.selectionEnd === field.value.length
    ) {
      const below = steps[index + 1];
      if (!below) {
        return;
      }
      getField(below.id)?.focus();
    } else {
      return;
    }
    event.preventDefault();
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>, step: Step) {
    const lines = splitLines(event.clipboardData.getData("text/plain"));
    if (lines.length > 1) {
      event.preventDefault();
      insert(step, event.currentTarget, lines);
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>, { id }: Step) {
    const row = event.currentTarget.closest<HTMLElement>("[data-step-id]")!;
    startDrag<string | null>(event.nativeEvent, row, {
      name: `step-${id}`,
      root: list.current!,
      findTarget: (_pointer, box) => {
        const rows = [
          ...list.current!.querySelectorAll<HTMLElement>("[data-step-id]"),
        ].filter((row) => row.dataset.stepId !== id);
        const index = getDropIndex(
          rows.map((row) => row.offsetHeight),
          0,
          box.top + box.height / 2 - list.current!.getBoundingClientRect().top,
        );
        return rows[index]?.dataset.stepId ?? null;
      },
      onTarget: (beforeId) => setDrag({ id, beforeId }),
      onEnd: (beforeId) =>
        flushSync(() => {
          setDrag(undefined);
          if (beforeId !== undefined) {
            onChange(moveBefore(steps, id, beforeId));
          }
        }),
    });
  }

  return (
    <div className="pb-3">
      <p role="status" className="sr-only">
        {moved}
      </p>
      <Glide within={list} selector="[data-glide^=step-]">
        <ul ref={list} aria-label="Steps">
          {shown.map((step) => {
            const { id, title, done } = step;
            return (
              <li
                key={id}
                data-step-id={id}
                data-glide={`step-${id}`}
                className="group/step relative flex items-start pr-3 pl-(--start)"
              >
                <span
                  className={cn("contents", drag?.id === id && "*:invisible")}
                >
                  <span
                    aria-hidden="true"
                    data-base-ui-swipe-ignore=""
                    className="absolute top-0 left-[calc(var(--start)-1.75rem)] grid h-8 w-6 cursor-grab touch-none place-items-center text-muted-foreground opacity-0 transition-opacity group-focus-within/step:opacity-60 group-hover/step:opacity-60 hover:opacity-100 pointer-coarse:opacity-60"
                    onPointerDown={(event) => handlePointerDown(event, step)}
                  >
                    <GripVerticalIcon className="size-4" />
                  </span>
                  <Checkbox
                    data-weekday={weekday}
                    className="mt-1.75 size-4.5 [&_svg]:size-3"
                    aria-label={title || "Step"}
                    checked={done}
                    onCheckedChange={(done) => onCheck(step, done)}
                  />
                  <textarea
                    rows={1}
                    aria-label="Step"
                    placeholder="Step"
                    autoComplete="off"
                    enterKeyHint="next"
                    maxLength={MAX_TITLE_LENGTH}
                    data-done={done ? "" : undefined}
                    className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent px-2.5 py-1.25 text-[1rem] outline-none placeholder:text-muted-foreground/70 data-done:text-muted-foreground data-done:line-through data-done:decoration-1 md:text-base"
                    value={title}
                    onChange={(event) => {
                      const title = event.currentTarget.value.replace(
                        /\s*\n\s*/g,
                        " ",
                      );
                      onChange(
                        steps.map((step) =>
                          step.id === id ? { ...step, title } : step,
                        ),
                      );
                    }}
                    onKeyDown={(event) => handleKeyDown(event, step)}
                    onPaste={(event) => {
                      handlePaste(event, step);
                      if (!event.defaultPrevented) {
                        checkPaste(event);
                      }
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove step${title && ` "${title}"`}`}
                    className="opacity-0 group-focus-within/step:opacity-100 group-hover/step:opacity-100 pointer-coarse:opacity-100"
                    onClick={() => remove(id)}
                  >
                    <XIcon />
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      </Glide>
      <p
        role="status"
        className="pr-5 pl-(--start) text-sm text-muted-foreground not-empty:pt-1.5"
      >
        {steps.length >= MAX_STEPS &&
          `A task has room for ${MAX_STEPS} steps.${
            leftOut > 0
              ? ` ${leftOut === 1 ? "One line" : `${leftOut} lines`} of what you pasted did not fit.`
              : ""
          }`}
      </p>
      {steps.length < MAX_STEPS && (
        <button
          ref={addButton}
          type="button"
          className="ml-(--start) flex h-8 items-center gap-2.5 rounded-sm pr-2 text-muted-foreground transition-colors hover:text-foreground pointer-coarse:h-10"
          onClick={add}
        >
          <PlusIcon className="size-4.5" />
          Add a step
        </button>
      )}
    </div>
  );
}
