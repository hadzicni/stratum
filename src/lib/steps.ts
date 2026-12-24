import { insertBefore } from "@/lib/board";
import type { Step } from "@/lib/task-input";

export const countDone = (steps: Step[]) =>
  steps.filter(({ done }) => done).length;

export function moveStep(
  steps: Step[],
  id: string,
  beforeId: string | null,
): Step[] {
  const byId = new Map(steps.map((step) => [step.id, step]));
  return insertBefore([...byId.keys()], id, beforeId).map((id) =>
    byId.get(id)!,
  );
}

const LIST_MARK = /^\s*(?:[-*+•]\s+)?(?:\[[ xX]?\]\s+)?/;

/** The lines of a pasted text, without the marks of a list. */
export const splitLines = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARK, "").trim())
    .filter(Boolean);

/**
 * Puts text at the selection of a step. Each further line becomes a step after it.
 */
export function insertLines(
  steps: Step[],
  id: string,
  { start, end }: { start: number; end: number },
  lines: string[],
  createId: () => string,
): Step[] {
  return steps.flatMap((step) => {
    if (step.id !== id || lines.length === 0) {
      return [step];
    }
    const texts = [...lines];
    texts[0] = step.title.slice(0, start) + texts[0];
    texts[texts.length - 1] += step.title.slice(end);
    return texts.map((title, index) =>
      index === 0 ? { ...step, title } : { id: createId(), title, done: false },
    );
  });
}
