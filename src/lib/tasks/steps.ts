import { MAX_STEPS, type Step } from "@/lib/tasks/task-input";

export const countDone = (steps: Step[]) =>
  steps.filter(({ done }) => done).length;

const LIST_MARK = /^\s*(?:[-*+•]\s+)?(?:\[[ xX]?\]\s+)?/;

/** The lines of a pasted text, without the marks of a list. */
export const splitLines = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARK, "").trim())
    .filter(Boolean);

/**
 * Puts text at the selection of a step. Each further line becomes a step after it, as long as
 * the task has room for one. What does not fit is left out, never a step that was there.
 */
export function insertLines(
  steps: Step[],
  id: string,
  { start, end }: { start: number; end: number },
  lines: string[],
  createId: () => string,
): Step[] {
  const room = Math.max(MAX_STEPS - steps.length, 0);
  return steps.flatMap((step) => {
    if (step.id !== id || lines.length === 0) {
      return [step];
    }
    const texts = lines.slice(0, room + 1);
    texts[0] = step.title.slice(0, start) + texts[0];
    texts[texts.length - 1] += step.title.slice(end);
    return texts.map((title, index) =>
      index === 0 ? { ...step, title } : { id: createId(), title, done: false },
    );
  });
}
