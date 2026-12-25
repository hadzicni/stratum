import { getPriorityLabel, type Priority } from "@/lib/tasks/priority";
import { cn } from "@/lib/utils";

/** From the bottom, so that more priority is a higher pile. */
const LAYERS = [1, 2, 3] as const;

/**
 * A pile of up to three layers. It says how high a priority is by its form alone, since
 * only days have a color.
 */
export const PriorityMark = ({
  priority,
  from,
  className,
}: {
  priority: Priority;
  /** What it was before the user changed it. The layers above that fall onto the pile. */
  from?: Priority;
  className?: string;
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="currentColor"
    className={cn("size-3.5 shrink-0", className)}
  >
    {LAYERS.map((layer) => (
      <rect
        key={layer}
        x={1.5}
        y={16 - layer * 4.75}
        width={13}
        height={3.25}
        rx={1.25}
        style={
          from !== undefined
            ? { animationDelay: `${(layer - from - 1) * 80}ms` }
            : undefined
        }
        className={cn(
          layer > priority && "opacity-25",
          from !== undefined && layer > from && layer <= priority && "pile",
        )}
      />
    ))}
  </svg>
);

/** The mark of a task, with its name for those who cannot see it. */
export const PriorityTag = ({
  priority,
  done = false,
}: {
  priority: Priority;
  /** What is done does not stand out anymore. */
  done?: boolean;
}) => (
  <span
    title={getPriorityLabel(priority)}
    className={cn(
      "flex shrink-0 items-center",
      priority === 3 && !done && "text-foreground",
    )}
  >
    <PriorityMark priority={priority} />
    <span className="sr-only">{getPriorityLabel(priority)}</span>
  </span>
);
