import { countDone } from "@/lib/tasks/steps";
import type { Step } from "@/lib/tasks/task-input";
import { cn } from "@/lib/utils";

/** More strips than this say less than the number next to them. */
const MAX_STRIPS = 7;

/** How far the steps of a task have come, as strips and as a number. */
export function StepCount({
  steps,
  weekday,
}: {
  steps: Step[];
  weekday?: number | null;
}) {
  const done = countDone(steps);
  return (
    <span data-weekday={weekday} className="flex items-center gap-1.5">
      {steps.length <= MAX_STRIPS && (
        <span
          aria-hidden="true"
          className="flex gap-0.5 @max-[17rem]/task:hidden"
        >
          {steps.map(({ id }, index) => (
            <span
              key={id}
              data-done={index < done ? "" : undefined}
              className={cn(
                "h-2.5 w-[3px] rounded-full bg-foreground/18 transition-colors duration-calm",
                weekday === undefined
                  ? "data-done:bg-muted-foreground"
                  : "data-done:bg-day",
              )}
            />
          ))}
        </span>
      )}
      <span className="tabular-nums">
        {done} of {steps.length}
        <span className="sr-only"> steps done</span>
      </span>
    </span>
  );
}
